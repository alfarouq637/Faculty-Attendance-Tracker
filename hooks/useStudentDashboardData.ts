import { useState, useEffect, useCallback } from 'react';
import { AttendanceRecord, LoginAttempt, Course, Schedule, StudentGroup } from '../types';
import { storageService } from '../services/storageService';

interface StudentDashboardData {
    myAttendance: AttendanceRecord[];
    loginHistory: LoginAttempt[];
    courses: Course[];
    schedules: Schedule[];
    mySchedules: Schedule[];
    isLoading: boolean;
}

/**
 * Custom hook to fetch and process all data needed for the Student Dashboard.
 * This centralizes the data loading logic, making the component cleaner.
 * @param studentId The ID of the currently logged-in student.
 * @returns An object containing student-specific data, a loading state, and a refetch function.
 */
export const useStudentDashboardData = (studentId: string) => {
    const [data, setData] = useState<StudentDashboardData>({
        myAttendance: [],
        loginHistory: [],
        courses: [],
        schedules: [],
        mySchedules: [],
        isLoading: true,
    });

    const fetchData = useCallback(() => {
        if (!studentId) {
            setData(d => ({ ...d, isLoading: false }));
            return;
        }
        setData(d => ({ ...d, isLoading: true }));

        try {
            const allAttendance = storageService.get<AttendanceRecord[]>('attendance', []);
            const allLoginAttempts = storageService.get<LoginAttempt[]>('login_attempts', []);
            const allCourses = storageService.get<Course[]>('courses', []);
            const allSchedules = storageService.get<Schedule[]>('schedules', []);
            const allGroups = storageService.get<StudentGroup[]>('student_groups', []);

            const studentAttendance = allAttendance.filter(rec => rec.studentId === studentId);
            const studentLoginHistory = allLoginAttempts
                .filter(att => att.userId === studentId)
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            
            const myGroupIds = allGroups.filter(g => g.studentIds.includes(studentId)).map(g => g.id);
            const studentSchedules = allSchedules.filter(s => myGroupIds.includes(s.groupId));

            setData({
                myAttendance: studentAttendance,
                loginHistory: studentLoginHistory,
                courses: allCourses,
                schedules: allSchedules,
                mySchedules: studentSchedules,
                isLoading: false,
            });
        } catch (error) {
            console.error("Failed to load student dashboard data:", error);
            setData(d => ({ ...d, isLoading: false }));
        }
    }, [studentId]);

    useEffect(() => {
        fetchData();
        
        window.addEventListener('storage_updated', fetchData);
        return () => {
            window.removeEventListener('storage_updated', fetchData);
        };
    }, [fetchData]);

    return { ...data, refetch: fetchData };
};