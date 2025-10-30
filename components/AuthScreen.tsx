
import React, { useState, useContext, useEffect } from 'react';
import { Role, AnyUser, LoginAttempt, RegistrationRequest } from '../types';
import { ROLES_AVAILABLE_FOR_REGISTRATION, ADMIN_SECRET_CODE } from '../constants';
import { AuthContext } from '../App';
import { Input } from './common/Input';
import { Button } from './common/Button';
import { UniversityLogo } from './icons';
import { storageService } from '../services/storageService';
import { useNotification } from './common/NotificationSystem';

export const AuthScreen = () => {
  const { login } = useContext(AuthContext);
  const { addNotification } = useNotification();
  const [selectedRole, setSelectedRole] = useState<Role>(Role.STUDENT);
  const [isLogin, setIsLogin] = useState(true);

  // Form fields
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [registrationKey, setRegistrationKey] = useState('');
  
  useEffect(() => {
    // Reset fields when switching between login and register
    setName('');
    setId('');
    setCollegeId('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setRegistrationKey('');
  }, [isLogin, selectedRole]);

  const handleAuth = async () => {
    try {
      const recordLoginAttempt = (userId: string, status: 'Success' | 'Failure') => {
        const attempts = storageService.get<LoginAttempt[]>('login_attempts', []);
        const newAttempt: LoginAttempt = {
            id: `login-${Date.now()}`,
            userId,
            timestamp: new Date().toISOString(),
            status,
        };
        storageService.set('login_attempts', [...attempts, newAttempt]);
      };

      if (isLogin) {
        // Mock login logic
        const users: AnyUser[] = JSON.parse(localStorage.getItem('users') || '[]');
        const user = users.find(u => u.name === name && u.role === selectedRole);
        
        if (!user) {
          addNotification('User not found.', 'error');
          return;
        }
        
        const userWithPassword = user as { password?: string };
        if (!userWithPassword.password) {
          // This case might happen for students added by supervisors without a password
           if (selectedRole === Role.STUDENT) {
             addNotification('Student account password not set. Contact a supervisor.', 'error');
             recordLoginAttempt(user.id, 'Failure');
             return;
           }
          addNotification('This account does not have a password. Please register or contact an admin.', 'error');
          recordLoginAttempt(user.id, 'Failure');
          return;
        }

        const hashedLoginPassword = await storageService.hash(password);
        if (userWithPassword.password !== hashedLoginPassword) {
          addNotification('Invalid credentials.', 'error');
          recordLoginAttempt(user.id, 'Failure');
          return;
        }
        
        recordLoginAttempt(user.id, 'Success');
        login(user);
        addNotification(`Welcome back, ${user.name}!`, 'success');

      } else { // Registration
        if (selectedRole === Role.ADMIN) {
            if (!password || password !== confirmPassword) {
                addNotification("Passwords do not match or are empty.", 'error');
                return;
            }
            if (registrationKey !== ADMIN_SECRET_CODE) {
                addNotification("Invalid Secret Code for Admin.", 'error');
                return;
            }
            const hashedPassword = await storageService.hash(password);
            const newUser: AnyUser = { 
                id: `user-${Date.now()}`, 
                name, 
                role: Role.ADMIN, 
                password: hashedPassword 
            };
            const users = JSON.parse(localStorage.getItem('users') || '[]');
            users.push(newUser);
            localStorage.setItem('users', JSON.stringify(users));
            login(newUser);
            addNotification('Admin account created successfully!', 'success');
        } else if (selectedRole === Role.STUDENT) {
            if (!name || !id) {
                addNotification("Name and Student ID are required.", 'error');
                return;
            }

            const users = storageService.get<AnyUser[]>('users', []);
            if (users.some(u => u.id === id)) {
                addNotification(`A user with ID ${id} already exists.`, 'error');
                return;
            }

            const requests = storageService.get<RegistrationRequest[]>('registration_requests', []);
            if (requests.some(r => r.studentId === id && r.status === 'pending')) {
                addNotification('A registration request with this ID is already pending.', 'error');
                return;
            }

            const newRequest: RegistrationRequest = {
                id: `req-${Date.now()}`,
                name,
                studentId: id,
                status: 'pending',
                timestamp: new Date().toISOString(),
            };

            storageService.set('registration_requests', [...requests, newRequest]);
            addNotification('Registration request submitted successfully. A supervisor will review it shortly.', 'success');
            setIsLogin(true); // Switch back to login view after request
        } else {
             addNotification("Registration for this role is not available through this form.", 'error');
        }
      }
    } catch (e: any) {
      addNotification(e.message || 'An unexpected error occurred.', 'error');
    }
  };

  const renderFormFields = () => {
    if (isLogin) {
      return (
        <>
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" />
          <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
        </>
      );
    }
    
    // Registration
    if (selectedRole === Role.ADMIN) {
        return <>
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" />
          <Input label="ID Number" value={id} onChange={(e) => setId(e.target.value)} placeholder="Enter your ID" />
          <Input label="New Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a strong password" />
          <Input label="Confirm Password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm your password" />
          <Input label="Secret Code" type="password" value={registrationKey} onChange={(e) => setRegistrationKey(e.target.value)} placeholder="Enter secret code" />
        </>;
    } else if (selectedRole === Role.STUDENT) {
        return <>
          <p className="text-center text-gray-400 text-sm mb-4">Submit your registration request. A supervisor will approve it and provide you with a temporary password.</p>
          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your full name" />
          <Input label="Student ID" value={id} onChange={(e) => setId(e.target.value)} placeholder="Enter your university ID" />
        </>
    } else if (selectedRole === Role.SUPERVISOR || selectedRole === Role.PROFESSOR) {
        return (
            <div className="bg-blue-900/50 border border-blue-700 text-blue-200 px-4 py-3 rounded-md relative text-sm" role="alert">
                <strong className="font-bold block">Administrator Action Required</strong>
                <span className="block sm:inline">Professor and Supervisor accounts must be created by a General Supervisor.</span>
                <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Please ask your faculty's General Supervisor to create an account for you.</li>
                    <li>If you are the General Supervisor, please register using that role first, then add staff from your dashboard.</li>
                </ul>
            </div>
        );
    }
    
    return <p className="text-center text-gray-400">Registration for this role is not available through this form.</p>;
  };

  const availableRoles = isLogin ? Object.values(Role) : ROLES_AVAILABLE_FOR_REGISTRATION;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-900 p-4">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-8">
            <UniversityLogo className="h-20 w-20 text-blue-500 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-white">Faculty of Computers & Information</h1>
            <p className="text-gray-400">Suez University Attendance System</p>
        </div>
        <div className="bg-gray-800 p-8 rounded-lg shadow-2xl border border-gray-700">
            <div className="flex border-b border-gray-700 mb-6">
                <button onClick={() => setIsLogin(true)} className={`flex-1 py-2 font-semibold text-center transition ${isLogin ? 'text-blue-400 border-b-2 border-blue-400' : 'text-gray-500'}`}>Login</button>
                <button onClick={() => setIsLogin(false)} className={`flex-1 py-2 font-semibold text-center transition ${!isLogin ? 'text-blue-400 border-b-2 border-blue-400' : 'text-gray-500'}`}>Register</button>
            </div>

            <div className="space-y-6">
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">I am a</label>
                    <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value as Role)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        {availableRoles.map(role => <option key={role} value={role}>{role}</option>)}
                    </select>
                </div>
                
                {renderFormFields()}

                <Button onClick={handleAuth} disabled={!isLogin && (selectedRole === Role.PROFESSOR || selectedRole === Role.SUPERVISOR)}>
                    {isLogin ? 'Login' : (selectedRole === Role.STUDENT ? 'Submit Request' : 'Register')}
                </Button>
            </div>
        </div>
      </div>
    </div>
  );
};
