const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bodyParser = require('body-parser');
const config = require('config');
const cors = require('cors');

const port = config.get('port');
const app = express();
const logger = require('./middlewares')


app.use(bodyParser.json());
app.use(cors({origin: "*"}));


app.get('/', (req, res, next) => {
    res.send('hello world!');
});

const server = app.listen(port, () => console.log(`Server is listening on port ${port}`));

// if you need DB, you can use this code. (set up in src/models/index.js)

//const db = require('./models');

// db.once('open', function () {           
//     console.log('DB Connected');
// });

// db.on('error', function (err) {
//     console.log('DB ERROR : ', err);
// });

const io = require("socket.io")(server, {
    cors: {
        origin:"*",
    }
});

const dataDir = path.join(__dirname, '..', 'data');
const dataFile = path.join(dataDir, 'store.json');

const ensureDataDir = () => {
    fs.mkdirSync(dataDir, { recursive: true });
};

const loadData = () => {
    ensureDataDir();
    if (!fs.existsSync(dataFile)) {
        return {
            users: {},
            groups: {},
            nextQq: 10001,
            nextGroupId: 1
        };
    }
    try {
        const raw = fs.readFileSync(dataFile, 'utf-8');
        return JSON.parse(raw);
    } catch (error) {
        console.error('Failed to load data store:', error);
        return {
            users: {},
            groups: {},
            nextQq: 10001,
            nextGroupId: 1
        };
    }
};

const saveData = () => {
    ensureDataDir();
    const serializedUsers = Object.fromEntries(users);
    const serializedGroups = Object.fromEntries(
        Array.from(groups.entries()).map(([id, group]) => [
            id,
            {
                id: group.id,
                name: group.name,
                members: Array.from(group.members)
            }
        ])
    );
    const payload = {
        users: serializedUsers,
        groups: serializedGroups,
        nextQq,
        nextGroupId
    };
    fs.writeFileSync(dataFile, JSON.stringify(payload, null, 2));
};

const store = loadData();
const users = new Map(Object.entries(store.users || {}));
const groups = new Map(
    Object.entries(store.groups || {}).map(([id, group]) => [
        id,
        { ...group, members: new Set(group.members || []) }
    ])
);
const socketsByQq = new Map();
let nextQq = store.nextQq || 10001;
let nextGroupId = store.nextGroupId || 1;

const defaultAvatar = "🐧";

const toPublicUser = (user) => {
    if (!user) {
        return null;
    }
    return {
        qq: user.qq,
        nickname: user.nickname,
        avatar: user.avatar,
        status: user.status
    };
};

const emitUserStatus = (user) => {
    io.emit('USER_STATUS_UPDATE', { user: toPublicUser(user) });
};

const hashPassword = (password) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash) => {
    if (!storedHash || !storedHash.includes(':')) {
        return false;
    }
    const [salt, hash] = storedHash.split(':');
    const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(candidate, 'hex'));
};

const ensureSocketSet = (qq) => {
    if (!socketsByQq.has(qq)) {
        socketsByQq.set(qq, new Set());
    }
    return socketsByQq.get(qq);
};

const addSocketForUser = (qq, socketId) => {
    const set = ensureSocketSet(qq);
    set.add(socketId);
};

const removeSocketForUser = (qq, socketId) => {
    if (!socketsByQq.has(qq)) {
        return;
    }
    const set = socketsByQq.get(qq);
    set.delete(socketId);
    if (set.size === 0) {
        socketsByQq.delete(qq);
    }
};

const getGroupsForUser = (qq) => {
    return Array.from(groups.values())
        .filter((group) => group.members.has(qq))
        .map((group) => ({
            id: group.id,
            name: group.name,
            members: Array.from(group.members)
                .map((memberQq) => toPublicUser(users.get(memberQq)))
                .filter(Boolean)
        }));
};

const emitGroupUpdate = (group) => {
    const payload = {
        id: group.id,
        name: group.name,
        members: Array.from(group.members)
            .map((memberQq) => toPublicUser(users.get(memberQq)))
            .filter(Boolean)
    };
    io.to(`group_${group.id}`).emit('GROUP_UPDATED', payload);
};

const setUserOfflineIfNeeded = (qq) => {
    const user = users.get(qq);
    if (user && !socketsByQq.has(qq)) {
        user.status = '离线';
        emitUserStatus(user);
        saveData();
    }
};

io.on('connection', (socket) => {
    console.log('socket connected');

    socket.on('disconnect', () => {
        const qq = socket.data?.qq;
        if (qq) {
            removeSocketForUser(qq, socket.id);
            setUserOfflineIfNeeded(qq);
        }
        console.log('socket disconnected');
    });

    socket.on('REGISTER', ({ password, nickname }, callback) => {
        if (!password || password.length < 2) {
            callback?.({ ok: false, error: '密码至少需要2位。' });
            return;
        }
        const qq = String(nextQq++);
        const passwordHash = hashPassword(password);
        const user = {
            qq,
            passwordHash,
            nickname: nickname?.trim() || `用户${qq}`,
            avatar: defaultAvatar,
            status: '离线'
        };
        users.set(qq, user);
        saveData();
        callback?.({ ok: true, qq });
    });

    socket.on('LOGIN', ({ qq, password }, callback) => {
        const user = users.get(qq);
        if (!user || !verifyPassword(password, user.passwordHash)) {
            callback?.({ ok: false, error: 'QQ号或密码不正确。' });
            return;
        }
        socket.data = { qq };
        addSocketForUser(qq, socket.id);
        user.status = '在线';
        emitUserStatus(user);
        saveData();
        const userGroups = getGroupsForUser(qq);
        userGroups.forEach((group) => socket.join(`group_${group.id}`));
        callback?.({
            ok: true,
            user: toPublicUser(user),
            groups: userGroups
        });
    });

    socket.on('LOGOUT', (callback) => {
        const qq = socket.data?.qq;
        if (!qq) {
            callback?.({ ok: false, error: '未登录。' });
            return;
        }
        removeSocketForUser(qq, socket.id);
        setUserOfflineIfNeeded(qq);
        socket.data = {};
        callback?.({ ok: true });
    });

    socket.on('CHECK_USER', ({ qq }, callback) => {
        const user = users.get(qq);
        if (!user) {
            callback?.({ ok: false, error: '用户不存在。' });
            return;
        }
        callback?.({ ok: true, user: toPublicUser(user) });
    });

    socket.on('UPDATE_PROFILE', ({ nickname, avatar }, callback) => {
        const qq = socket.data?.qq;
        const user = users.get(qq);
        if (!user) {
            callback?.({ ok: false, error: '请先登录。' });
            return;
        }
        if (nickname?.trim()) {
            user.nickname = nickname.trim();
        }
        if (avatar) {
            user.avatar = avatar;
        }
        emitUserStatus(user);
        getGroupsForUser(qq).forEach((group) => emitGroupUpdate(groups.get(group.id)));
        saveData();
        callback?.({ ok: true, user: toPublicUser(user) });
    });

    socket.on('UPDATE_STATUS', ({ status }, callback) => {
        const qq = socket.data?.qq;
        const user = users.get(qq);
        if (!user) {
            callback?.({ ok: false, error: '请先登录。' });
            return;
        }
        user.status = status || '在线';
        emitUserStatus(user);
        saveData();
        callback?.({ ok: true, user: toPublicUser(user) });
    });

    socket.on('CREATE_GROUP', ({ name }, callback) => {
        const qq = socket.data?.qq;
        const user = users.get(qq);
        if (!user) {
            callback?.({ ok: false, error: '请先登录。' });
            return;
        }
        if (!name?.trim()) {
            callback?.({ ok: false, error: '请输入群名称。' });
            return;
        }
        const id = String(nextGroupId++);
        const group = {
            id,
            name: name.trim(),
            members: new Set([qq])
        };
        groups.set(id, group);
        socket.join(`group_${id}`);
        emitGroupUpdate(group);
        saveData();
        callback?.({
            ok: true,
            group: {
                id,
                name: group.name,
                members: [toPublicUser(user)]
            }
        });
    });

    socket.on('JOIN_GROUP', ({ id }, callback) => {
        const qq = socket.data?.qq;
        const user = users.get(qq);
        const group = groups.get(id);
        if (!user) {
            callback?.({ ok: false, error: '请先登录。' });
            return;
        }
        if (!group) {
            callback?.({ ok: false, error: '群号不存在。' });
            return;
        }
        group.members.add(qq);
        socket.join(`group_${id}`);
        emitGroupUpdate(group);
        saveData();
        callback?.({
            ok: true,
            group: {
                id: group.id,
                name: group.name,
                members: Array.from(group.members).map((memberQq) => toPublicUser(users.get(memberQq)))
            }
        });
    });

    socket.on('SEND_GROUP_MESSAGE', ({ groupId, text }, callback) => {
        const qq = socket.data?.qq;
        const user = users.get(qq);
        const group = groups.get(groupId);
        if (!text?.trim()) {
            callback?.({ ok: false, error: '消息不能为空。' });
            return;
        }
        if (!user || !group || !group.members.has(qq)) {
            callback?.({ ok: false, error: '无法发送群消息。' });
            return;
        }
        const message = {
            id: `${Date.now()}_${Math.random()}`,
            from: toPublicUser(user),
            text,
            timestamp: Date.now()
        };
        io.to(`group_${groupId}`).emit('GROUP_MESSAGE', { groupId, message });
        callback?.({ ok: true });
    });

    socket.on('SEND_PRIVATE_MESSAGE', ({ to, text }, callback) => {
        const qq = socket.data?.qq;
        const sender = users.get(qq);
        const receiver = users.get(to);
        if (!text?.trim()) {
            callback?.({ ok: false, error: '消息不能为空。' });
            return;
        }
        if (!sender || !receiver) {
            callback?.({ ok: false, error: '对方不存在。' });
            return;
        }
        const message = {
            id: `${Date.now()}_${Math.random()}`,
            from: toPublicUser(sender),
            to: toPublicUser(receiver),
            text,
            timestamp: Date.now()
        };
        const receiverSockets = socketsByQq.get(to);
        if (receiverSockets) {
            receiverSockets.forEach((socketId) => io.to(socketId).emit('PRIVATE_MESSAGE', message));
        }
        const senderSockets = socketsByQq.get(qq);
        if (senderSockets) {
            senderSockets.forEach((socketId) => io.to(socketId).emit('PRIVATE_MESSAGE', message));
        }
        callback?.({ ok: true });
    });
});
