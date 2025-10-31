import React, { useContext, useState, useEffect, useCallback } from 'react';
import { AuthContext } from '../App';
import { UniversityLogo, LogoutIcon, UserCircleIcon } from './icons';
import { AnyUser, Course, Professor, Role, Student, StudentGroup, Supervisor, Schedule, Admin } from '../types';
import { storageService } from '../services/storageService';
import { Card } from './common/Card';
import { Button } from './common/Button';
import { Input } from './common/Input';
import { useNotification } from './common/NotificationSystem';
import { Modal } from './common/Modal';
import { UserProfileModal } from './UserProfileModal';

interface DashboardProps {
    user: AnyUser;
    children: React.ReactNode;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, children }) => {
    const { logout } = useContext(AuthContext);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100">
            <header className="bg-gray-800/50 backdrop-blur-sm sticky top-0 z-10 border-b border-gray-700">
                <div className="container mx-auto px-4 py-3 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <UniversityLogo className="h-10 w-10 text-blue-500" />
                        <div>
                            <h1 className="text-xl font-bold text-white">{user.name}</h1>
                            <p className="text-sm text-blue-400">{user.role}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={() => setIsProfileModalOpen(true)}
                            className="flex items-center gap-2 text-gray-400 hover:text-white transition duration-150 p-2 rounded-md hover:bg-gray-700"
                            title="Edit Profile"
                        >
                            <UserCircleIcon className="h-6 w-6" />
                            <span className="hidden md:inline">Profile</span>
                        </button>
                        <button 
                            onClick={logout} 
                            className="flex items-center gap-2 text-gray-400 hover:text-white transition duration-150 p-2 rounded-md hover:bg-gray-700"
                            title="Logout"
                        >
                            <LogoutIcon className="h-6 w-6" />
                            <span className="hidden md:inline">Logout</span>
                        </button>
                    </div>
                </div>
            </header>
            <main className="container mx-auto p-4 md:p-6">
                {children}
            </main>
            { user && <UserProfileModal 
                isOpen={isProfileModalOpen} 
                onClose={() => setIsProfileModalOpen(false)} 
                user={user} 
            /> }
        </div>
    );
};

// --- Shared Dashboard Components ---

export const ManageCourses: React.FC = () => {
    const { addNotification } = useNotification();
    const [courses, setCourses] = useState<Course[]>([]);
    const [professors, setProfessors] = useState<Professor[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState<Course | null>(null);

    const [courseName, setCourseName] = useState('');
    const [selectedProfessorId, setSelectedProfessorId] = useState('');

    const loadData = useCallback(() => {
        setCourses(storageService.get<Course[]>('courses', []));
        const allUsers = storageService.get<AnyUser[]>('users', []);
        const profs = allUsers.filter(user => user.role === Role.PROFESSOR) as Professor[];
        setProfessors(profs);
    }, []);

    useEffect(() => {
        loadData();
        window.addEventListener('storage_updated', loadData);
        return () => {
            window.removeEventListener('storage_updated', loadData);
        };
    }, [loadData]);

    const handleOpenModal = (course: Course | null = null) => {
        setEditingCourse(course);
        if (course) {
            setCourseName(course.name);
            setSelectedProfessorId(course.professorId);
        } else {
            setCourseName('');
            setSelectedProfessorId('');
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingCourse(null);
        setCourseName('');
        setSelectedProfessorId('');
    };
    
    const handleSaveCourse = () => {
        if (!courseName || !selectedProfessorId) {
            addNotification('Course name and professor are required.', 'error');
            return;
        }

        let updatedCourses;
        if (editingCourse) {
            updatedCourses = courses.map(c => 
                c.id === editingCourse.id ? { ...c, name: courseName, professorId: selectedProfessorId } : c
            );
        } else {
            const newCourse: Course = {
                id: `course-${Date.now()}`,
                name: courseName,
                professorId: selectedProfessorId,
            };
            updatedCourses = [...courses, newCourse];
        }
        storageService.set('courses', updatedCourses);
        addNotification(`Course "${courseName}" saved successfully.`, 'success');
        handleCloseModal();
    };

    const handleDeleteCourse = (courseId: string) => {
        if (window.confirm('Are you sure you want to delete this course?')) {
            const currentCourses = storageService.get<Course[]>('courses', []);
            const updatedCourses = currentCourses.filter(c => c.id !== courseId);
            storageService.set('courses', updatedCourses);
            addNotification('Course deleted.', 'success');
        }
    };
    
    const getProfessorName = (profId: string) => {
        return professors.find(p => p.id === profId)?.name || 'N/A';
    }

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Manage Courses</h2>
                <Button onClick={() => handleOpenModal(null)}>Add New Course</Button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Course Name</th>
                            <th scope="col" className="px-6 py-3">Assigned Professor</th>
                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {courses.length > 0 ? courses.map(course => (
                            <tr key={course.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{course.name}</td>
                                <td className="px-6 py-4">{getProfessorName(course.professorId)}</td>
                                <td className="px-6 py-4 flex gap-4 justify-end">
                                    <button onClick={() => handleOpenModal(course)} className="font-medium text-blue-400 hover:underline">Edit</button>
                                    <button onClick={() => handleDeleteCourse(course.id)} className="font-medium text-red-400 hover:underline">Delete</button>
                                </td>
                            </tr>
                        )) : (
                           <tr>
                                <td colSpan={3} className="text-center py-8 text-gray-500">No courses found. Add one to get started.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={editingCourse ? 'Edit Course' : 'Add New Course'}>
                <div className="space-y-4">
                    <Input 
                        label="Course Name"
                        value={courseName}
                        onChange={(e) => setCourseName(e.target.value)}
                        placeholder="e.g., Introduction to AI"
                    />
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Assign Professor</label>
                        <select 
                            value={selectedProfessorId} 
                            onChange={(e) => setSelectedProfessorId(e.target.value)} 
                            className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="" disabled>Select a professor</option>
                            {professors.map(prof => (
                                <option key={prof.id} value={prof.id}>{prof.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex justify-end gap-4 pt-4">
                        <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
                        <Button onClick={handleSaveCourse}>{editingCourse ? 'Update' : 'Save'} Course</Button>
                    </div>
                </div>
            </Modal>
        </Card>
    );
};

export const ManageStudentGroups: React.FC = () => {
    const { addNotification } = useNotification();
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);

    const [groupName, setGroupName] = useState('');
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

    const loadData = useCallback(() => {
        setGroups(storageService.get<StudentGroup[]>('student_groups', []));
        const allUsers = storageService.get<AnyUser[]>('users', []);
        const studentUsers = allUsers.filter(user => user.role === Role.STUDENT) as Student[];
        setStudents(studentUsers);
    }, []);

    useEffect(() => {
        loadData();
        window.addEventListener('storage_updated', loadData);
        return () => {
            window.removeEventListener('storage_updated', loadData);
        };
    }, [loadData]);

    const handleOpenModal = (group: StudentGroup | null = null) => {
        setEditingGroup(group);
        if (group) {
            setGroupName(group.name);
            setSelectedStudentIds(group.studentIds);
        } else {
            setGroupName('');
            setSelectedStudentIds([]);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingGroup(null);
        setGroupName('');
        setSelectedStudentIds([]);
    };

    const handleStudentSelect = (studentId: string) => {
        setSelectedStudentIds(prev =>
            prev.includes(studentId)
                ? prev.filter(id => id !== studentId)
                : [...prev, studentId]
        );
    };

    const handleSaveGroup = () => {
        if (!groupName) {
            addNotification('Please enter a group name.', 'error');
            return;
        }

        const currentGroups = storageService.get<StudentGroup[]>('student_groups', []);
        let updatedGroups;
        if (editingGroup) {
            updatedGroups = currentGroups.map(g =>
                g.id === editingGroup.id ? { ...g, name: groupName, studentIds: selectedStudentIds } : g
            );
        } else {
            const newGroup: StudentGroup = {
                id: `group-${Date.now()}`,
                name: groupName,
                studentIds: selectedStudentIds,
            };
            updatedGroups = [...currentGroups, newGroup];
        }
        storageService.set('student_groups', updatedGroups);
        addNotification(`Group "${groupName}" saved.`, 'success');
        handleCloseModal();
    };

    const handleDeleteGroup = (groupId: string) => {
        if (window.confirm('Are you sure you want to delete this group? This action cannot be undone.')) {
            const currentGroups = storageService.get<StudentGroup[]>('student_groups', []);
            const updatedGroups = currentGroups.filter(g => g.id !== groupId);
            storageService.set('student_groups', updatedGroups);
            addNotification('Group deleted.', 'success');
        }
    };

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Manage Student Groups</h2>
                <Button onClick={() => handleOpenModal(null)}>Create New Group</Button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Group Name</th>
                            <th scope="col" className="px-6 py-3">Number of Students</th>
                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {groups.length > 0 ? groups.map(group => (
                            <tr key={group.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{group.name}</td>
                                <td className="px-6 py-4">{group.studentIds.length}</td>
                                <td className="px-6 py-4 flex gap-4 justify-end">
                                    <button onClick={() => handleOpenModal(group)} className="font-medium text-blue-400 hover:underline">Edit</button>
                                    <button onClick={() => handleDeleteGroup(group.id)} className="font-medium text-red-400 hover:underline">Delete</button>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={3} className="text-center py-8 text-gray-500">No student groups found. Create one to get started.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={editingGroup ? 'Edit Student Group' : 'Create New Student Group'}>
                <div className="space-y-4">
                    <Input
                        label="Group Name"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="e.g., Section A, Lab Group 1"
                    />
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Assign Students ({selectedStudentIds.length} selected)</label>
                        <div className="max-h-60 overflow-y-auto bg-gray-900/50 p-3 rounded-md border border-gray-600">
                            {students.length > 0 ? students.map(student => (
                                <div key={student.id} className="flex items-center p-2 rounded hover:bg-gray-700">
                                    <input
                                        type="checkbox"
                                        id={`student-checkbox-${student.id}`}
                                        checked={selectedStudentIds.includes(student.id)}
                                        onChange={() => handleStudentSelect(student.id)}
                                        className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-blue-500 focus:ring-blue-500"
                                    />
                                    <label htmlFor={`student-checkbox-${student.id}`} className="ml-3 text-sm text-gray-300">
                                        {student.name} <span className="text-gray-500">({student.id})</span>
                                    </label>
                                </div>
                            )) : (
                                <p className="text-gray-500 text-sm text-center">No students have been added to the system yet.</p>
                            )}
                        </div>
                    </div>
                    <div className="flex justify-end gap-4 pt-4">
                        <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
                        <Button onClick={handleSaveGroup}>{editingGroup ? 'Update' : 'Save'} Group</Button>
                    </div>
                </div>
            </Modal>
        </Card>
    );
};

export const ManageStaff: React.FC = () => {
    const { addNotification } = useNotification();
    const [staff, setStaff] = useState<(Supervisor | Professor)[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<Supervisor | Professor | null>(null);

    const [role, setRole] = useState<Role.SUPERVISOR | Role.PROFESSOR>(Role.SUPERVISOR);
    const [name, setName] = useState('');
    const [collegeId, setCollegeId] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    
    const loadStaff = useCallback(() => {
        const users = storageService.get<AnyUser[]>('users', []);
        setStaff(users.filter(u => u.role === Role.SUPERVISOR || u.role === Role.PROFESSOR) as (Supervisor | Professor)[]);
    }, []);

    useEffect(() => { 
        loadStaff(); 
        window.addEventListener('storage_updated', loadStaff);
        return () => {
            window.removeEventListener('storage_updated', loadStaff);
        };
    }, [loadStaff]);

    const resetForm = () => {
        setRole(Role.SUPERVISOR);
        setName('');
        setCollegeId('');
        setEmail('');
        setPassword('');
        setEditingUser(null);
    };

    const handleOpenModal = (user: Supervisor | Professor | null = null) => {
        setEditingUser(user);
        if (user) {
            setRole(user.role);
            setName(user.name);
            if (user.role === Role.SUPERVISOR) setCollegeId(user.collegeId);
            if (user.role === Role.PROFESSOR) setEmail(user.email);
            setPassword(''); // Don't show existing password
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };
    
    const handleCloseModal = () => {
        setIsModalOpen(false);
        resetForm();
    };

    const handleSaveStaff = async () => {
        if (!name || (!password && !editingUser)) {
            addNotification('Name and password are required for new staff.', 'error');
             return;
        }
        if (role === Role.PROFESSOR && !email) {
            addNotification('Email is required for professors.', 'error');
            return;
        }
         if (role === Role.SUPERVISOR && !collegeId) {
            addNotification('College ID is required for supervisors.', 'error');
            return;
        }

        const users = storageService.get<AnyUser[]>('users', []);
        
        if (editingUser) {
            // Update existing user
            const userIndex = users.findIndex(u => u.id === editingUser.id);
            if (userIndex === -1) return;

            const userToUpdate = { ...users[userIndex], name, role };

            if(role === Role.SUPERVISOR) (userToUpdate as Supervisor).collegeId = collegeId;
            if(role === Role.PROFESSOR) (userToUpdate as Professor).email = email;

            if (password) {
                (userToUpdate as Supervisor | Professor | Student | Admin).password = await storageService.hash(password);
            }
            
            const updatedUsers = [...users];
            updatedUsers[userIndex] = userToUpdate;
            storageService.set('users', updatedUsers);
        } else {
            // Add new user
            const hashedPassword = await storageService.hash(password);
            const newUser: AnyUser = {
                id: `${role.toLowerCase().replace(' ','-')}-${Date.now()}`,
                name,
                role,
                password: hashedPassword,
                ...(role === Role.SUPERVISOR ? { collegeId } : { email })
            };
            storageService.set('users', [...users, newUser]);
        }
        addNotification(`Staff member ${name} saved successfully.`, 'success');
        handleCloseModal();
    };

    const handleDeleteStaff = (userId: string) => {
        if(window.confirm('Are you sure you want to delete this staff member?')) {
            const users = storageService.get<AnyUser[]>('users', []);
            const updatedUsers = users.filter(u => u.id !== userId);
            storageService.set('users', updatedUsers);
            addNotification('Staff member deleted.', 'success');
        }
    };


    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Manage Staff</h2>
                <Button onClick={() => handleOpenModal(null)}>Add New Staff</Button>
            </div>
             <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Name</th>
                            <th scope="col" className="px-6 py-3">Role</th>
                            <th scope="col" className="px-6 py-3">Email / College ID</th>
                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {staff.length > 0 ? staff.map(user => (
                            <tr key={user.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{user.name}</td>
                                <td className="px-6 py-4">{user.role}</td>
                                <td className="px-6 py-4">{user.role === Role.PROFESSOR ? user.email : user.collegeId}</td>
                                <td className="px-6 py-4 flex gap-4 justify-end">
                                    <button onClick={() => handleOpenModal(user)} className="font-medium text-blue-400 hover:underline">Edit</button>
                                    <button onClick={() => handleDeleteStaff(user.id)} className="font-medium text-red-400 hover:underline">Delete</button>
                                </td>
                            </tr>
                        )) : (
                           <tr>
                                <td colSpan={4} className="text-center py-8 text-gray-500">No staff found. Add one to get started.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
             <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={editingUser ? 'Edit Staff Member' : 'Add New Staff Member'}>
                <div className="space-y-4">
                    <Input label="Name" value={name} onChange={e => setName(e.target.value)} />
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Role</label>
                        <select value={role} onChange={e => setRole(e.target.value as Role.SUPERVISOR | Role.PROFESSOR)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value={Role.SUPERVISOR}>Regular Supervisor</option>
                            <option value={Role.PROFESSOR}>Professor</option>
                        </select>
                    </div>
                    {role === Role.SUPERVISOR && <Input label="College ID" value={collegeId} onChange={e => setCollegeId(e.target.value)} />}
                    {role === Role.PROFESSOR && <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} />}
                    <Input label={editingUser ? "New Password (optional)" : "Password"} type="password" value={password} onChange={e => setPassword(e.target.value)} />

                     <div className="flex justify-end gap-4 pt-4">
                        <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
                        <Button onClick={handleSaveStaff}>{editingUser ? 'Update' : 'Save'} Staff</Button>
                    </div>
                </div>
            </Modal>
        </Card>
    );
};

export const ManageSchedules: React.FC = () => {
    const { addNotification } = useNotification();
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
    const [professors, setProfessors] = useState<Professor[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);

    // Form state
    const [courseId, setCourseId] = useState('');
    const [groupId, setGroupId] = useState('');
    const [day, setDay] = useState('Monday');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [supervisorIds, setSupervisorIds] = useState<string[]>([]);
    
    const loadData = useCallback(() => {
        setSchedules(storageService.get<Schedule[]>('schedules', []));
        setCourses(storageService.get<Course[]>('courses', []));
        setGroups(storageService.get<StudentGroup[]>('student_groups', []));
        const users = storageService.get<AnyUser[]>('users', []);
        setSupervisors(users.filter(u => u.role === Role.SUPERVISOR) as Supervisor[]);
        setProfessors(users.filter(u => u.role === Role.PROFESSOR) as Professor[]);
    }, []);

    useEffect(() => { 
        loadData(); 
        window.addEventListener('storage_updated', loadData);
        return () => {
            window.removeEventListener('storage_updated', loadData);
        };
    }, [loadData]);
    
    const resetForm = () => {
        setCourseId(''); setGroupId(''); setDay('Monday');
        setStartTime(''); setEndTime(''); setSupervisorIds([]);
        setEditingSchedule(null);
    };

    const handleOpenModal = (schedule: Schedule | null = null) => {
        if(schedule) {
            setEditingSchedule(schedule);
            setCourseId(schedule.courseId);
            setGroupId(schedule.groupId);
            setDay(schedule.day);
            setStartTime(schedule.startTime);
            setEndTime(schedule.endTime);
            setSupervisorIds(schedule.supervisorIds);
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        resetForm();
    };

    const handleSaveSchedule = () => {
        if (!courseId || !groupId || !day || !startTime || !endTime) {
            addNotification('Please fill all schedule fields.', 'error');
            return;
        }
        const currentSchedules = storageService.get<Schedule[]>('schedules', []);
        let updatedSchedules;
        if (editingSchedule) {
            updatedSchedules = currentSchedules.map(s => s.id === editingSchedule.id ? { ...s, courseId, groupId, day, startTime, endTime, supervisorIds } : s);
        } else {
            const newSchedule: Schedule = {
                id: `schedule-${Date.now()}`,
                courseId, groupId, day, startTime, endTime, supervisorIds
            };
            updatedSchedules = [...currentSchedules, newSchedule];
        }
        storageService.set('schedules', updatedSchedules);
        addNotification('Schedule saved successfully.', 'success');
        handleCloseModal();
    };
    
    const handleDeleteSchedule = (id: string) => {
        if(window.confirm('Are you sure you want to delete this schedule?')) {
            const currentSchedules = storageService.get<Schedule[]>('schedules', []);
            const updated = currentSchedules.filter(s => s.id !== id);
            storageService.set('schedules', updated);
            addNotification('Schedule deleted.', 'success');
        }
    };

    const getCourseName = (id: string) => courses.find(c => c.id === id)?.name || 'N/A';
    const getGroupName = (id: string) => groups.find(g => g.id === id)?.name || 'N/A';
    const getSupervisorNames = (ids: string[]) => {
        if (ids.length === 0) return 'None';
        return ids.map(id => supervisors.find(s => s.id === id)?.name || 'Unknown').join(', ');
    }

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Manage Lecture Schedules</h2>
                <Button onClick={() => handleOpenModal()}>Add New Schedule</Button>
            </div>
             <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th className="px-6 py-3">Course</th>
                            <th className="px-6 py-3">Group</th>
                            <th className="px-6 py-3">Schedule</th>
                            <th className="px-6 py-3">Assigned Supervisor(s)</th>
                            <th className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {schedules.length > 0 ? schedules.map(s => (
                            <tr key={s.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{getCourseName(s.courseId)}</td>
                                <td className="px-6 py-4">{getGroupName(s.groupId)}</td>
                                <td className="px-6 py-4">{s.day}, {s.startTime} - {s.endTime}</td>
                                <td className="px-6 py-4">{getSupervisorNames(s.supervisorIds)}</td>
                                <td className="px-6 py-4 flex gap-4 justify-end">
                                    <button onClick={() => handleOpenModal(s)} className="font-medium text-blue-400 hover:underline">Edit</button>
                                    <button onClick={() => handleDeleteSchedule(s.id)} className="font-medium text-red-400 hover:underline">Delete</button>
                                </td>
                            </tr>
                        )) : (
                           <tr>
                                <td colSpan={5} className="text-center py-8 text-gray-500">No schedules found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={editingSchedule ? "Edit Schedule" : "Add New Schedule"}>
                <div className="space-y-4">
                    <select value={courseId} onChange={e => setCourseId(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="" disabled>Select Course</option>
                        {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <select value={groupId} onChange={e => setGroupId(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="" disabled>Select Student Group</option>
                        {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                    <div className="grid grid-cols-3 gap-4">
                        <select value={day} onChange={e => setDay(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                           {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <Input label="" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} />
                        <Input label="" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Assign Supervisors</label>
                        <div className="max-h-40 overflow-y-auto bg-gray-900/50 p-3 rounded-md border border-gray-600">
                            {supervisors.map(sup => (
                                <div key={sup.id} className="flex items-center p-2 rounded hover:bg-gray-700">
                                    <input
                                        type="checkbox"
                                        id={`sup-check-${sup.id}`}
                                        checked={supervisorIds.includes(sup.id)}
                                        onChange={() => setSupervisorIds(prev => prev.includes(sup.id) ? prev.filter(id => id !== sup.id) : [...prev, sup.id])}
                                        className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-blue-500 focus:ring-blue-500"
                                    />
                                    <label htmlFor={`sup-check-${sup.id}`} className="ml-3 text-sm text-gray-300">{sup.name}</label>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="flex justify-end gap-4 pt-4">
                        <Button variant="secondary" onClick={handleCloseModal}>Cancel</Button>
                        <Button onClick={handleSaveSchedule}>{editingSchedule ? 'Update' : 'Save'} Schedule</Button>
                    </div>
                </div>
            </Modal>
        </Card>
    );
};