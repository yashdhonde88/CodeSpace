import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
export function ProtectedRoute() {
    const { user, initialized } = useAuthStore();
    const location = useLocation();
    if (!initialized) {
        return (<div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary"/>
        <p className="text-sm">Restoring workspace session...</p>
      </div>);
    }
    if (!user) {
        return <Navigate to="/login" replace state={{ from: location }}/>;
    }
    return <Outlet />;
}
