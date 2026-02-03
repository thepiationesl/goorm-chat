import { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from "react-toastify";

import ChatComp from '../components/Chat';
import { SocketContext } from '../contexts/SocketContext';

const Chat = () => {
    const { roomId, userId: initialUserId } = useParams();
    const { joinRoom, sendMessage, changeNickname, updateMessage, updateUsers, onNicknameAccepted } = useContext(SocketContext);
    const [ messages, setMessages ] = useState([]);
    const [ users, setUsers ] = useState([]);
    const [ currentUserId, setCurrentUserId ] = useState(initialUserId);
    const navigate = useNavigate();
    
    const addMessage = (message) => {
        setMessages((prev) => prev.concat(message));
    }

    const addSystemMessage = (text) => {
        setMessages((prev) => prev.concat({ userId: 'system', message: text, type: 'system' }));
    }

    const isInvalidNickname = (nickname) => {
        const pattern = /^\S.{0,14}\S$/;
        return nickname.length > 16 || nickname.length < 2 || !pattern.test(nickname);
    }
        
    useEffect(() => {
        try {
            joinRoom({userId: initialUserId, roomId});
            updateMessage(addMessage);
            updateUsers((data) => setUsers(data.users));
            onNicknameAccepted(({ userId }) => {
                setCurrentUserId(userId);
                if (userId !== initialUserId) {
                    navigate(`/chat-room/${roomId}/${userId}`, { replace: true });
                }
            });
        } catch {
            navigate('/');
        }
    }, []);
    
    const submitMessage = (message) => {
        if (!message.trim()) {
            toast.error("메세지를 입력해주세요.");
            return;
        }

        if (message.startsWith('/nick ')) {
            const nextName = message.replace('/nick ', '').trim();
            if (isInvalidNickname(nextName)) {
                toast.error("닉네임은 앞뒤 공백 없는 2~16글자만 가능합니다.");
                return;
            }
            changeNickname({ roomId, userId: nextName });
            return;
        }

        if (message.startsWith('/me ')) {
            const actionText = message.replace('/me ', '').trim();
            if (!actionText) {
                toast.error("행동 메시지를 입력해주세요.");
                return;
            }
            sendMessage({ roomId, userId: currentUserId, message: actionText, type: 'action' });
            return;
        }

        if (message.startsWith('/help')) {
            addSystemMessage("사용 가능 명령어: /nick 새닉네임, /me 행동메시지, /help");
            return;
        }

        sendMessage({roomId, userId: currentUserId, message});
    }
    
    return (
        <ChatComp
            submitMessage={submitMessage}
            messages={messages}
            myId={currentUserId}
            users={users}
            roomId={roomId}
        />
    );
}

export default Chat;
