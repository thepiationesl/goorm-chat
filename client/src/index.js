import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from './pages/login';
import AppPage from './pages/app';
import { SocketContextProvider } from './contexts/SocketContext';


const Root = () => {
    return (
        <BrowserRouter>
            <SocketContextProvider>
              <Routes>
                <Route path="/" element={<Login />} />
                <Route path="/app" element={<AppPage />} />
              </Routes>
            </SocketContextProvider>
        </BrowserRouter>
    )
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
