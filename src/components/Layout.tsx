import { Outlet } from 'react-router-dom';
import { Navigation } from './shared/Navigation';

export const Layout = () => {
    return (
        <div className="min-h-screen flex flex-col" style={{ background: '#06101f' }}>
            <Navigation />
            <main className="flex-1">
                <Outlet />
            </main>
        </div>
    );
};
