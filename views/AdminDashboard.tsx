import React, { useState, useContext } from 'react';
import { Admin, AnyUser } from '../types';
import { Dashboard, ManageCourses, ManageStudentGroups, ManageStaff, ManageSchedules } from '../components/Dashboard';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useNotification } from '../components/common/NotificationSystem';
import { storageService } from '../services/storageService';
import { AuthContext } from '../App';

const LocationAuthority: React.FC<{ admin: Admin }> = ({ admin }) => {
    const { addNotification } = useNotification();
    const { updateCurrentUser } = useContext(AuthContext);
    const [isUpdating, setIsUpdating] = useState(false);

    const setLocation = () => {
        setIsUpdating(true);
        if (!navigator.geolocation) {
            addNotification("Geolocation is not supported by your browser.", 'error');
            setIsUpdating(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                const newLocation = {
                    lat: latitude,
                    lon: longitude,
                    timestamp: Date.now(),
                };

                const users = storageService.get<AnyUser[]>('users', []);
                const userIndex = users.findIndex(u => u.id === admin.id);
                if (userIndex !== -1) {
                    const updatedAdmin = { ...users[userIndex], location: newLocation };
                    users[userIndex] = updatedAdmin;
                    storageService.set('users', users);
                    updateCurrentUser(updatedAdmin as Admin);
                    addNotification("Your location has been set as the authoritative lecture hub.", 'success');
                }
                setIsUpdating(false);
            },
            (error) => {
                addNotification(`Error getting location: ${error.message}`, 'error');
                setIsUpdating(false);
            },
            { enableHighAccuracy: true }
        );
    };
    
    const adminWithLocation = admin as Admin & { location?: { lat: number; lon: number; timestamp: number }};

    return (
        <Card>
            <h2 className="text-xl font-bold text-white mb-4">Set Authoritative Location</h2>
            <p className="text-gray-400 mb-4">Set your current location as the central point for taking attendance. Supervisors must be within 100 meters of this point.</p>
            {adminWithLocation.location ? (
                <div className="text-sm text-gray-300 bg-gray-700/50 p-3 rounded-md mb-4">
                    <p>Current hub location set at:</p>
                    <p className="font-mono">Lat: {adminWithLocation.location.lat.toFixed(5)}, Lon: {adminWithLocation.location.lon.toFixed(5)}</p>
                    <p className="text-xs text-gray-500">Set on: {new Date(adminWithLocation.location.timestamp).toLocaleString()}</p>
                </div>
            ) : (
                 <p className="text-sm text-yellow-400 p-3 rounded-md bg-yellow-900/50 mb-4">No authoritative location has been set yet.</p>
            )}
            <Button onClick={setLocation} disabled={isUpdating}>
                {isUpdating ? 'Getting Location...' : 'Set My Location as Lecture Hub'}
            </Button>
        </Card>
    );
};

interface AdminDashboardProps {
  user: Admin;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user }) => {
    return (
        <Dashboard user={user}>
            <div className="space-y-6">
                <LocationAuthority admin={user} />
                <ManageStaff />
                <ManageSchedules />
                <ManageCourses />
                <ManageStudentGroups />
            </div>
        </Dashboard>
    );
};