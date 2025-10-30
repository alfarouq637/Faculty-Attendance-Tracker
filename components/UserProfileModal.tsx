import React, { useState, useEffect, useContext } from 'react';
import { AnyUser, Role, Supervisor, Professor } from '../types';
import { Input } from './common/Input';
import { Button } from './common/Button';
import { Modal } from './common/Modal';
import { useNotification } from './common/NotificationSystem';
import { storageService } from '../services/storageService';
import { AuthContext } from '../App';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AnyUser;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose, user }) => {
  const { updateCurrentUser } = useContext(AuthContext);
  const { addNotification } = useNotification();

  // Profile Info State
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState('');
  const [collegeId, setCollegeId] = useState('');

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  useEffect(() => {
    // Reset state when modal opens or user changes
    if (isOpen) {
      setName(user.name);
      if (user.role === Role.PROFESSOR) setEmail((user as Professor).email);
      if (user.role === Role.SUPERVISOR) setCollegeId((user as Supervisor).collegeId);
      // Clear password fields
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [isOpen, user]);

  const handleProfileUpdate = () => {
    if (!name) {
      addNotification('Name cannot be empty.', 'error');
      return;
    }

    const users = storageService.get<AnyUser[]>('users', []);
    const userIndex = users.findIndex(u => u.id === user.id);

    if (userIndex === -1) {
      addNotification('Could not find user to update.', 'error');
      return;
    }

    const updatedUser = { ...users[userIndex], name };

    if (updatedUser.role === Role.PROFESSOR) (updatedUser as Professor).email = email;
    if (updatedUser.role === Role.SUPERVISOR) (updatedUser as Supervisor).collegeId = collegeId;

    users[userIndex] = updatedUser;
    storageService.set('users', users);
    
    updateCurrentUser(updatedUser);
    addNotification('Profile updated successfully!', 'success');
    onClose();
  };
  
  const handlePasswordChange = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
        addNotification('Please fill all password fields.', 'error');
        return;
    }
    if (newPassword !== confirmPassword) {
        addNotification('New passwords do not match.', 'error');
        return;
    }

    const users = storageService.get<AnyUser[]>('users', []);
    const userInDb = users.find(u => u.id === user.id) as AnyUser & { password?: string };

    if (!userInDb || !userInDb.password) {
        addNotification('Error retrieving user data.', 'error');
        return;
    }

    const currentPasswordHash = await storageService.hash(currentPassword);
    if (currentPasswordHash !== userInDb.password) {
        addNotification('Current password is incorrect.', 'error');
        return;
    }

    const newPasswordHash = await storageService.hash(newPassword);
    userInDb.password = newPasswordHash;

    const userIndex = users.findIndex(u => u.id === user.id);
    users[userIndex] = userInDb;

    storageService.set('users', users);
    updateCurrentUser(userInDb);

    addNotification('Password changed successfully.', 'success');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile">
      <div className="space-y-6">
        {/* Profile Info Section */}
        <div className="space-y-4">
          <h4 className="text-lg font-semibold border-b border-gray-700 pb-2 text-gray-200">Profile Information</h4>
          <Input label="Name" value={name} onChange={e => setName(e.target.value)} />
          {user.role === Role.PROFESSOR && (
            <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          )}
          {user.role === Role.SUPERVISOR && (
            <Input label="College ID" value={collegeId} onChange={e => setCollegeId(e.target.value)} />
          )}
          <Button onClick={handleProfileUpdate}>Update Profile</Button>
        </div>

        {/* Password Change Section */}
        <div className="space-y-4">
          <h4 className="text-lg font-semibold border-b border-gray-700 pb-2 text-gray-200">Change Password</h4>
          <Input label="Current Password" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
          <Input label="New Password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
          <Input label="Confirm New Password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          <Button onClick={handlePasswordChange} variant="secondary">Change Password</Button>
        </div>
      </div>
    </Modal>
  );
};
