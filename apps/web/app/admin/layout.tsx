import { isAdmin } from '../../lib/auth.server';
import AdminLogin from '../../components/admin-login';
export default async function AdminLayout({children}: {children:React.ReactNode}) {
  if (!await isAdmin()) return <AdminLogin/>;
  return <>{children}</>;
}
