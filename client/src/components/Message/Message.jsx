import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';

import style from './Message.module.scss';

const Message = ({userId, text, showName, myId, type = 'message'}) => {
    const isMyMessage = userId === myId;
    const isSystemMessage = type === 'system';
    const isActionMessage = type === 'action';

    if (isSystemMessage) {
        return (
            <ListItem className={style.Message__system}>
                <div>{text}</div>
            </ListItem>
        );
    }
        
    return (
        <ListItem className={isMyMessage? style.Message__my__wrapper : style.Message__other__wrapper}>
            <Stack>
                {showName && <div className={style.Message__name}>{userId}</div>}
                <div className={isActionMessage ? style.Message__action : (isMyMessage? style.Message__my : style.Message__other)}>
                    {isActionMessage ? `* ${userId} ${text}` : text}
                </div>
            </Stack>
        </ListItem>
                    
    );
}

export default Message;
