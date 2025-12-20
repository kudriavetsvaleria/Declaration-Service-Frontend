import { Outlet } from 'react-router-dom';
import { Navigation } from './shared/Navigation';
import { Footer } from './shared/Footer';

export const Layout = () => {
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-gray-50 flex flex-col">
            <Navigation />
            <main className="flex-1">
                <Outlet />
            </main>
            <Footer />
        </div>
    );
};
