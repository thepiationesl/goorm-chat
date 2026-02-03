import { useState, useEffect, useRef } from 'react';

import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';

import Message from '../Message';
import style from './Chat.module.scss';

const Chat = ({messages, submitMessage, myId, users, roomId}) => {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef(null);

    const onChange = (e) => {
        setInput(e.currentTarget.value);
    }
    
    const onClick = () => {
        submitMessage(input);
        setInput('');
    }

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };
    
    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    return (
        <Container maxWidth="md" className={style.Chat__wrapper}>
            <div className={style.Chat__header}>
                <div className={style.Chat__room}>#{roomId}</div>
                <div className={style.Chat__subtitle}>온라인: {users.length}명</div>
            </div>
            <div className={style.Chat__body}>
                <div className={style.Chat__panel}>
                    <List className={style.Chat__list} >
                        {messages.map(({userId, message, type}, index) => {
                            const previous = messages[index - 1];
                            const showName = type === 'message' && (!index || previous?.userId !== userId || previous?.type !== 'message');
                            return (
                                <Message 
                                    key={`${userId}_${index}`}
                                    userId={userId}
                                    myId={myId}
                                    text={message}
                                    type={type}
                                    showName={showName}
                                />
                            );
                        })}
                    <div ref={messagesEndRef} />
                    </List>
                    <Stack direction="row" className={style.Chat__input}>
                        <TextField 
                            className={style.Chat__input__textfield}
                            onChange={onChange} 
                            value={input} 
                            placeholder="메시지를 입력하세요. (/help 확인)"
                            onKeyPress={(e) => (e.key === "Enter" ? onClick() : null)}
                        />
                        <Button onClick={onClick} variant="outlined" className={style.Chat__input__button}>전송</Button>
                    </Stack>
                </div>
                <aside className={style.Chat__sidebar}>
                    <div className={style.Chat__sidebar__title}>참여자</div>
                    <ul className={style.Chat__sidebar__list}>
                        {users.map((user) => (
                            <li key={user} className={user === myId ? style.Chat__sidebar__me : null}>
                                {user}
                            </li>
                        ))}
                    </ul>
                </aside>
            </div>
        </Container>
    )
}

export default Chat;
