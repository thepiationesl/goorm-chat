import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from "react-toastify";

import { SocketContext } from '../contexts/SocketContext';
import style from './page.module.scss';
import 'react-toastify/dist/ReactToastify.css';

const Login = () => {
    const { register, login } = useContext(SocketContext);
    const navigate = useNavigate();
    const [registerForm, setRegisterForm] = useState({ nickname: '', password: '' });
    const [loginForm, setLoginForm] = useState({ qq: '', password: '' });

    const onRegisterChange = (field) => (event) => {
        setRegisterForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

    const onLoginChange = (field) => (event) => {
        setLoginForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

    const handleRegister = () => {
        if (!registerForm.password.trim()) {
            toast.error('请输入密码。');
            return;
        }
        register({ password: registerForm.password, nickname: registerForm.nickname }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '注册失败。');
                return;
            }
            toast.success(`注册成功！你的QQ号是 ${response.qq}`);
            setLoginForm((prev) => ({ ...prev, qq: response.qq }));
        });
    };

    const handleLogin = () => {
        if (!loginForm.qq.trim() || !loginForm.password.trim()) {
            toast.error('请输入QQ号和密码。');
            return;
        }
        login({ qq: loginForm.qq, password: loginForm.password }, (response) => {
            if (!response?.ok) {
                toast.error(response?.error || '登录失败。');
                return;
            }
            sessionStorage.setItem('qq-user', JSON.stringify(response.user));
            sessionStorage.setItem('qq-groups', JSON.stringify(response.groups));
            navigate('/app');
        });
    };

    return (
        <div className={style.Page}>
            <div className={style.Window}>
                <div className={style.Window__titlebar}>
                    <div>QQ 2001 · 经典登录</div>
                    <div className={style.Window__controls}>
                        <span className={style.Window__button} />
                        <span className={style.Window__button} />
                        <span className={style.Window__button} />
                    </div>
                </div>
                <div className={style.Window__body}>
                    <div className={style.Login__panel}>
                        <div className={style.Login__panel__title}>注册新QQ</div>
                        <div className={style.Field}>
                            <label>昵称（可选）</label>
                            <input className={style.Input} value={registerForm.nickname} onChange={onRegisterChange('nickname')} />
                        </div>
                        <div className={style.Field}>
                            <label>密码</label>
                            <input className={style.Input} type="password" value={registerForm.password} onChange={onRegisterChange('password')} />
                        </div>
                        <button className={style.RetroButton} onClick={handleRegister}>立即注册</button>
                    </div>
                    <div className={style.Login__panel}>
                        <div className={style.Login__panel__title}>登录QQ</div>
                        <div className={style.Field}>
                            <label>QQ号</label>
                            <input className={style.Input} value={loginForm.qq} onChange={onLoginChange('qq')} />
                        </div>
                        <div className={style.Field}>
                            <label>密码</label>
                            <input className={style.Input} type="password" value={loginForm.password} onChange={onLoginChange('password')} />
                        </div>
                        <button className={style.RetroButton} onClick={handleLogin}>登录</button>
                    </div>
                </div>
                <div className={style.Login__footer}>
                    复古QQ聊天室 · 仅文本消息 · 无需邮箱验证
                </div>
            </div>
            <ToastContainer />
        </div>
    );
};

export default Login;
