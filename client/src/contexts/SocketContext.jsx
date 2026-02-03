import { useEffect, useRef, createContext } from "react";
import io from "socket.io-client";

export const SocketContext = createContext();

export const SocketContextProvider = ({children}) => {
    const socketRef = useRef(null);
    
    useEffect(()=>{
        socketRef.current = io(process.env.REACT_APP_SERVER_URL);
        return () => {
            socketRef.current?.disconnect();
        }
    }, [])
    
    const register = (payload, callback) => {
        socketRef.current?.emit('REGISTER', payload, callback);
    }

    const login = (payload, callback) => {
        socketRef.current?.emit('LOGIN', payload, callback);
    }

    const logout = (callback) => {
        socketRef.current?.emit('LOGOUT', callback);
    }

    const checkUser = (payload, callback) => {
        socketRef.current?.emit('CHECK_USER', payload, callback);
    }

    const updateProfile = (payload, callback) => {
        socketRef.current?.emit('UPDATE_PROFILE', payload, callback);
    }

    const updateStatus = (payload, callback) => {
        socketRef.current?.emit('UPDATE_STATUS', payload, callback);
    }

    const createGroup = (payload, callback) => {
        socketRef.current?.emit('CREATE_GROUP', payload, callback);
    }

    const joinGroup = (payload, callback) => {
        socketRef.current?.emit('JOIN_GROUP', payload, callback);
    }

    const sendGroupMessage = (payload, callback) => {
        socketRef.current?.emit('SEND_GROUP_MESSAGE', payload, callback);
    }

    const sendPrivateMessage = (payload, callback) => {
        socketRef.current?.emit('SEND_PRIVATE_MESSAGE', payload, callback);
    }

    const onGroupMessage = (func) => {
        socketRef.current?.on('GROUP_MESSAGE', func);
        return () => socketRef.current?.off('GROUP_MESSAGE', func);
    }

    const onPrivateMessage = (func) => {
        socketRef.current?.on('PRIVATE_MESSAGE', func);
        return () => socketRef.current?.off('PRIVATE_MESSAGE', func);
    }

    const onUserStatusUpdate = (func) => {
        socketRef.current?.on('USER_STATUS_UPDATE', func);
        return () => socketRef.current?.off('USER_STATUS_UPDATE', func);
    }

    const onGroupUpdated = (func) => {
        socketRef.current?.on('GROUP_UPDATED', func);
        return () => socketRef.current?.off('GROUP_UPDATED', func);
    }
    
    return (
        <SocketContext.Provider value={{
            register,
            login,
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
        }}>
            {children}
        </SocketContext.Provider>
    );
}
