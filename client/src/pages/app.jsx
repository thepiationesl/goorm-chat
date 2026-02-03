import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from "react-toastify";

import { SocketContext } from '../contexts/SocketContext';
import style from './page.module.scss';
import 'react-toastify/dist/ReactToastify.css';

const avatarOptions = ['🐧', '🕹️', '🎧', '💾', '📟', '📺'];
const statusOptions = ['在线', '离开', '忙碌', '隐身'];

const App = () => {
    const navigate = useNavigate();
    const {
        logout,
        checkUser,
        updateProfile,
        updateStatus,
        createGroup,
        joinGroup,
        sendGroupMessage,
        sendPrivateMessage,
        onGroupMessage,
        onPrivateMessage,
        onUserStatusUpdate,
        onGroupUpdated
    } = useContext(SocketContext);
    const [user, setUser] = useState(null);
    const userRef = useRef(null);
    const [groups, setGroups] = useState([]);
    const [userDirectory, setUserDirectory] = useState({});
    const [messageMap, setMessageMap] = useState({});
    const [activeChat, setActiveChat] = useState(null);
    const [input, setInput] = useState('');
    const [groupName, setGroupName] = useState('');
    const [groupId, setGroupId] = useState('');
    const [privateQq, setPrivateQq] = useState('');
    const [profileForm, setProfileForm] = useState({ nickname: '', avatar: avatarOptions[0] });

    useEffect(() => {
        const storedUser = sessionStorage.getItem('qq-user');
        if (!storedUser) {
            navigate('/');
            return;
        }
        const parsedUser = JSON.parse(storedUser);
        const storedGroups = JSON.parse(sessionStorage.getItem('qq-groups') || '[]');
        setUser(parsedUser);
        setGroups(storedGroups);
        setProfileForm({ nickname: parsedUser.nickname, avatar: parsedUser.avatar });
        setUserDirectory({ [parsedUser.qq]: parsedUser });
        if (storedGroups.length) {
            setActiveChat({ type: 'group', id: storedGroups[0].id });
        }
    }, [navigate]);

    useEffect(() => {
        userRef.current = user;
    }, [user]);

    useEffect(() => {
        const offGroup = onGroupMessage(({ groupId: incomingGroupId, message }) => {
            setMessageMap((prev) => {
                const existing = prev[`group_${incomingGroupId}`] || [];
                return { ...prev, [`group_${incomingGroupId}`]: existing.concat(message) };
            });
            setUserDirectory((prev) => ({ ...prev, [message.from.qq]: message.from }));
        });

        const offPrivate = onPrivateMessage((message) => {
            const currentUser = userRef.current;
            const otherQq = message.from.qq === currentUser?.qq ? message.to.qq : message.from.qq;
            setMessageMap((prev) => {
                const existing = prev[`private_${otherQq}`] || [];
                return { ...prev, [`private_${otherQq}`]: existing.concat(message) };
            });
            setUserDirectory((prev) => ({
                ...prev,
                [message.from.qq]: message.from,
                [message.to.qq]: message.to
            }));
        });

        const offStatus = onUserStatusUpdate(({ user: updatedUser }) => {
            setUserDirectory((prev) => ({ ...prev, [updatedUser.qq]: updatedUser }));
            if (updatedUser.qq === userRef.current?.qq) {
                setUser(updatedUser);
                sessionStorage.setItem('qq-user', JSON.stringify(updatedUser));
            }
        });

        const offGroupUpdated = onGroupUpdated((group) => {
            setGroups((prev) => {
                const existing = prev.filter((item) => item.id !== group.id);
                const next = existing.concat(group).sort((a, b) => Number(a.id) - Number(b.id));
                sessionStorage.setItem('qq-groups', JSON.stringify(next));
                return next;
            });
            setUserDirectory((prev) => {
                const next = { ...prev };
                group.members.forEach((member) => {
                    next[member.qq] = member;
                });
                return next;
            });
        });

        return () => {
            offGroup?.();
            offPrivate?.();
            offStatus?.();
            offGroupUpdated?.();
        };
    }, [onGroupMessage, onPrivateMessage, onUserStatusUpdate, onGroupUpdated]);

    const activeMessages = useMemo(() => {
        if (!activeChat) {
            return [];
        }
        const key = `${activeChat.type}_${activeChat.id}`;
        return messageMap[key] || [];
    }, [activeChat, messageMap]);

    const privateContacts = useMemo(() => {
        return Object.values(userDirectory)
            .filter((item) => item.qq !== user?.qq)
            .sort((a, b) => a.qq.localeCompare(b.qq));
    }, [userDirectory, user]);

    const handleSend = () => {
        if (!input.trim() || !activeChat) {
            if (!input.trim()) {
                toast.error('请输入消息内容。');
            }
            return;
        }
        const text = input.trim();
        if (activeChat.type === 'group') {
            sendGroupMessage({ groupId: activeChat.id, text }, (response) => {
                if (!response?.ok) {
                    toast.error(response?.error || '群消息发送失败。');
                }
            });
        } else {
            sendPrivateMessage({ to: activeChat.id, text }, (response) => {
                if (!response?.ok) {
                    toast.error(response?.error || '私聊发送失败。');
                }
            });
        }
        setInput('');
    };

    const handleCreateGroup = () => {
        if (!groupName.trim()) {
            toast.error('请输入群名称。');
            return;
        }
        createGroup({ name: groupName }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '创建群失败。');
                return;
            }
            setGroupName('');
            setActiveChat({ type: 'group', id: response.group.id });
        });
    };

    const handleJoinGroup = () => {
        if (!groupId.trim()) {
            toast.error('请输入群号。');
            return;
        }
        joinGroup({ id: groupId }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '加群失败。');
                return;
            }
            setGroupId('');
            setActiveChat({ type: 'group', id: response.group.id });
        });
    };

    const handleStartPrivate = () => {
        if (!privateQq.trim()) {
            toast.error('请输入对方QQ号。');
            return;
        }
        const targetQq = privateQq.trim();
        checkUser({ qq: targetQq }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '对方不存在。');
                return;
            }
            setUserDirectory((prev) => ({ ...prev, [response.user.qq]: response.user }));
            setActiveChat({ type: 'private', id: targetQq });
            setPrivateQq('');
        });
    };

    const handleProfileSave = () => {
        updateProfile({ nickname: profileForm.nickname, avatar: profileForm.avatar }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '保存失败。');
                return;
            }
            setUser(response.user);
            sessionStorage.setItem('qq-user', JSON.stringify(response.user));
            toast.success('资料已更新。');
        });
    };

    const handleStatusChange = (event) => {
        const status = event.target.value;
        updateStatus({ status }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '状态更新失败。');
                return;
            }
            setUser(response.user);
            sessionStorage.setItem('qq-user', JSON.stringify(response.user));
        });
    };

    if (!user) {
        return null;
    }

    const activeGroup = activeChat?.type === 'group' ? groups.find((group) => group.id === activeChat.id) : null;
    const activePrivate = activeChat?.type === 'private' ? userDirectory[activeChat.id] : null;

    return (
        <div className={style.Page}>
            <div className={style.AppLayout}>
                <div className={style.AppHeader}>
                    <div className={style.AppHeader__title}>
                        <span className={style.LogoBadge}>QQ</span>
                        <span>QQ 2001 复古聊天室</span>
                    </div>
                    <div>欢迎回来：{user.nickname} ({user.qq})</div>
                </div>
                <div className={style.Sidebar}>
                    <div className={style.ProfileCard}>
                        <div className={style.Avatar}>{user.avatar}</div>
                        <div>
                            <div>{user.nickname}</div>
                            <div className={style.SmallText}>QQ号：{user.qq}</div>
                        </div>
                    </div>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>在线状态</div>
                        <select className={style.StatusSelect} value={user.status} onChange={handleStatusChange}>
                            {statusOptions.map((status) => (
                                <option value={status} key={status}>{status}</option>
                            ))}
                        </select>
                    </div>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>群列表</div>
                        {groups.map((group) => (
                            <div
                                key={group.id}
                                className={`${style.ListItem} ${activeChat?.type === 'group' && activeChat?.id === group.id ? style.ListItemActive : ''}`}
                                onClick={() => setActiveChat({ type: 'group', id: group.id })}
                            >
                                <span>{group.name}</span>
                                <span className={style.SmallText}>#{group.id}</span>
                            </div>
                        ))}
                    </div>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>最近私聊</div>
                        {privateContacts.map((contact) => (
                            <div
                                key={contact.qq}
                                className={`${style.ListItem} ${activeChat?.type === 'private' && activeChat?.id === contact.qq ? style.ListItemActive : ''}`}
                                onClick={() => setActiveChat({ type: 'private', id: contact.qq })}
                            >
                                <span>{contact.avatar} {contact.nickname}</span>
                                <span className={style.SmallText}>{contact.status}</span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className={style.ChatPanel}>
                    <div className={style.ChatHeader}>
                        <div className={style.ChatHeader__title}>
                            {activeChat?.type === 'group' && activeGroup ? `${activeGroup.name} (#${activeGroup.id})` : ''}
                            {activeChat?.type === 'private' && activePrivate ? `${activePrivate.nickname} (${activePrivate.qq})` : ''}
                            {!activeChat ? '请选择群或私聊对象' : ''}
                        </div>
                        <div className={style.SmallText}>纯文本模式 · 复古体验</div>
                    </div>
                    <div className={style.ChatMessages}>
                        {activeMessages.map((message) => (
                            <div key={message.id} className={style.ChatBubble}>
                                <div className={style.ChatBubble__name}>
                                    {message.from.avatar} {message.from.nickname} ({message.from.qq})
                                </div>
                                <div className={style.ChatBubble__text}>{message.text}</div>
                            </div>
                        ))}
                    </div>
                    <div className={style.ChatInputRow}>
                        <input
                            className={style.Input}
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            placeholder="输入聊天内容..."
                            onKeyPress={(event) => (event.key === 'Enter' ? handleSend() : null)}
                        />
                        <button className={style.RetroButton} onClick={handleSend}>发送</button>
                    </div>
                </div>
                <div className={style.Rightbar}>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>资料设定</div>
                        <div className={style.Field}>
                            <label>昵称</label>
                            <input
                                className={style.Input}
                                value={profileForm.nickname}
                                onChange={(event) => setProfileForm((prev) => ({ ...prev, nickname: event.target.value }))}
                            />
                        </div>
                        <div className={style.Field}>
                            <label>头像</label>
                            <select
                                className={style.StatusSelect}
                                value={profileForm.avatar}
                                onChange={(event) => setProfileForm((prev) => ({ ...prev, avatar: event.target.value }))}
                            >
                                {avatarOptions.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                        </div>
                        <button className={style.RetroButton} onClick={handleProfileSave}>保存资料</button>
                    </div>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>群操作</div>
                        <div className={style.Field}>
                            <label>创建群</label>
                            <input className={style.Input} value={groupName} onChange={(event) => setGroupName(event.target.value)} />
                            <button className={style.RetroButton} onClick={handleCreateGroup}>创建</button>
                        </div>
                        <div className={style.Field}>
                            <label>加入群（群号）</label>
                            <input className={style.Input} value={groupId} onChange={(event) => setGroupId(event.target.value)} />
                            <button className={style.RetroButton} onClick={handleJoinGroup}>加入</button>
                        </div>
                    </div>
                    <div className={style.ListBox}>
                        <div className={style.ListBox__title}>发起私聊</div>
                        <div className={style.Field}>
                            <label>对方QQ号</label>
                            <input className={style.Input} value={privateQq} onChange={(event) => setPrivateQq(event.target.value)} />
                            <button className={style.RetroButton} onClick={handleStartPrivate}>开始聊天</button>
                        </div>
                    </div>
                </div>
                <div className={style.AppHeader}>
                    <div className={style.SmallText}>复古QQ2001 · 无文件传输 · 无邮箱验证</div>
                    <button className={style.RetroButton} onClick={() => {
                        logout((response) => {
                            if (response && !response.ok) {
                                toast.error(response.error || '退出失败。');
                                return;
                            }
                            sessionStorage.clear();
                            navigate('/');
                        });
                    }}>退出</button>
                </div>
            </div>
            <ToastContainer />
        </div>
    );
};

export default App;
