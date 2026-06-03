import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { notificationsApi } from '../services/api';
import { getNotificationIcon, getNotificationLabel, NotificationTypeKey } from '../utils/notificationDisplay';
import './NotificationsPage.css';
import PageHeader from './layout/PageHeader';

interface Notification {
  id: number;
  message: string;
  date: string;
  type: NotificationTypeKey | string;
  read: boolean;
  entityType?: string;
  entityId?: number;
}

const NotificationsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [expandedNotification, setExpandedNotification] = useState<number | null>(null);
  const [notificationDetails, setNotificationDetails] = useState<Record<number, any>>({});
  const [filterType, setFilterType] = useState<string>('ALL');

  const markAsRead = async (id: number) => {
    try {
      await notificationsApi.markNotificationAsRead(id);
      setNotifications(prev => 
        prev.map((notif: Notification) => 
          notif.id === id ? { ...notif, read: true } : notif
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadNotifications = notifications.filter((notif: Notification) => !notif.read);
      const readPromises = unreadNotifications
        .map((notif: Notification) => notificationsApi.markNotificationAsRead(notif.id));

      await Promise.all(readPromises);
      
      setNotifications(prev => 
        prev.map((notif: Notification) => ({ ...notif, read: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const deleteNotification = async (id: number) => {
    try {
      await notificationsApi.deleteNotification(id);
      setNotifications(prev => prev.filter((notif: Notification) => notif.id !== id));
      setUnreadCount(prev => {
        const deletedNotif = notifications.find((notif: Notification) => notif.id === id);
        return deletedNotif && !deletedNotif.read ? prev - 1 : prev;
      });
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const fetchNotificationDetails = async (notification: Notification) => {
    if (notificationDetails[notification.id]) {
      return;
    }

    try {
      let details: any = {};

      if (notification.type === 'EVALUATION_RECEIVED') {
        // Extract info from notification message since we can't fetch evaluation details directly
        details = {
          type: 'evaluation',
          message: notification.message,
          date: notification.date
        };
      } else if (notification.type === 'ASSIGNMENT_ASSIGNED' && notification.entityId) {
        const response = await fetch(`http://localhost:8082/api/assignments/${notification.entityId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
          }
        });
        if (response.ok) {
          const assignment = await response.json();
          details = {
            type: 'assignment',
            parcours: assignment.parcoursNom,
            startDate: assignment.dateDebut,
            endDate: assignment.dateFinPrevue,
            status: assignment.statut
          };
        } else {
          details = {
            type: 'assignment',
            message: notification.message,
            date: notification.date
          };
        }
      } else if (notification.type === 'PARCOURS_COMPLETE' && notification.entityId) {
        const response = await fetch(`http://localhost:8082/api/parcours/${notification.entityId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
          }
        });
        if (response.ok) {
          const parcours = await response.json();
          details = {
            type: 'parcours',
            description: parcours.description,
            category: parcours.categorieCible,
            department: parcours.departementCible,
            estimatedDuration: parcours.dureeGlobaleEstimee
          };
        } else {
          details = {
            type: 'parcours',
            message: notification.message,
            date: notification.date
          };
        }
      } else if (notification.type === 'CHECKLIST_COMPLETE' && notification.entityId) {
        const response = await fetch(`http://localhost:8082/api/checklists/${notification.entityId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token')}`
          }
        });
        if (response.ok) {
          const checklist = await response.json();
          details = {
            type: 'checklist',
            title: checklist.titre,
            status: checklist.statut,
            completionDate: checklist.dateCompletion
          };
        } else {
          details = {
            type: 'checklist',
            message: notification.message,
            date: notification.date
          };
        }
      } else {
        // For other notification types, show basic info
        details = {
          type: 'general',
          message: notification.message,
          date: notification.date,
          entityType: notification.entityType,
          entityId: notification.entityId
        };
      }

      setNotificationDetails(prev => ({ ...prev, [notification.id]: details }));
    } catch (error) {
      console.error('Error fetching notification details:', error);
      // Set basic details even if fetch fails
      setNotificationDetails(prev => ({
        ...prev,
        [notification.id]: {
          type: 'general',
          message: notification.message,
          date: notification.date,
          entityType: notification.entityType,
          entityId: notification.entityId
        }
      }));
    }
  };

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        console.log('Fetching notifications...');
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        console.log('Token exists:', !!token);
        
        const response = await notificationsApi.getNotifications();
        console.log('Notifications response:', response);
        
        if (response && Array.isArray(response)) {
          const notifs = response.map((notif: any) => ({
            id: notif.id || Date.now(),
            message: notif.message || 'Notification',
            date: new Date(notif.dateCreation || '').toLocaleDateString(),
            type: notif.type || 'SYSTEM_ALERT',
            read: notif.read || false,
            entityType: notif.entityType,
            entityId: notif.entityId
          }));
          
          setNotifications(notifs);
          setUnreadCount(notifs.filter((notif: Notification) => !notif.read).length);
        }
      } catch (error) {
        console.error('Error fetching notifications:', error);
        // If we get 401, redirect to login
        if ((error as any).response?.status === 401) {
          console.log('Authentication failed, redirecting to login');
          navigate('/login');
        }
      } finally {
        setLoading(false);
      }
    };

    if (isAuthenticated) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) {
    return (
      <div className="notifications-page">
        <div className="login-prompt">
          <h2>Please log in to view notifications</h2>
          <button onClick={() => navigate('/login')} className="login-btn">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="notifications-page">
        <div className="loading">Loading notifications...</div>
      </div>
    );
  }

  const filteredNotifications = notifications.filter(notification => {
    if (filterType === 'ALL') return true;
    if (filterType === 'EVALUATION') return notification.type === 'EVALUATION_RECEIVED';
    if (filterType === 'CHECKLIST') return notification.type === 'CHECKLIST_COMPLETE' || notification.type === 'CHECKLIST_BLOQUEE' || notification.type === 'ETAPE_COMPLETE';
    if (filterType === 'ASSIGNMENT') return notification.type === 'ASSIGNMENT_ASSIGNED' || notification.type === 'ASSIGNMENT_COMPLETE' || notification.type === 'ASSIGNMENT_OVERDUE';
    if (filterType === 'DOCUMENT') return notification.type === 'DOCUMENT_UPLOADED' || notification.type === 'DOCUMENT_MISSING' || notification.type === 'DOCUMENT_SIGNED';
    if (filterType === 'USER') return notification.type === 'USER_CREATED' || notification.type === 'USER_UPDATED' || notification.type === 'USER_DELETED';
    if (filterType === 'SYSTEM') return notification.type === 'SYSTEM_ALERT' || notification.type === 'DEADLINE_REMINDER';
    return notification.type === filterType;
  });

  return (
    <div className="notifications-page">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} non lue(s)` : 'Vous êtes à jour'}
        actions={
          <>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="notification-filter-select"
            >
              <option value="ALL">All Types</option>
              <option value="EVALUATION">Evaluations</option>
              <option value="CHECKLIST">Checklists</option>
              <option value="ASSIGNMENT">Assignments</option>
              <option value="DOCUMENT">Documents</option>
              <option value="USER">Users</option>
              <option value="SYSTEM">System</option>
            </select>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllAsRead} className="btn btn-secondary btn-sm">
                Tout marquer comme lu
              </button>
            )}
          </>
        }
      />

      <main className="notifications-main">
        {filteredNotifications.length === 0 ? (
          <div className="no-notifications">
            <div className="empty-state">
              <div className="empty-icon">📭</div>
              <h3>No notifications found</h3>
              <p>No notifications match the selected filter.</p>
            </div>
          </div>
        ) : (
          <div className="notifications-list">
            {filteredNotifications.map(notification => (
              <div 
                key={notification.id} 
                className={`notification-item ${notification.read ? 'read' : 'unread'} ${notification.type}`}
              >
                <div className="notification-content">
                  <div className="notification-header">
                    <span className="notification-date">{notification.date}</span>
                    <span
                      className={`notification-type ${notification.type}`}
                      title={getNotificationLabel(notification.type)}
                    >
                      {getNotificationIcon(notification.type)}
                    </span>
                  </div>
                  <span className="notification-type-label">{getNotificationLabel(notification.type)}</span>
                  <div className="notification-message">
                    {notification.message}
                  </div>
                  {expandedNotification === notification.id && (
                    <div className="notification-details">
                      {notificationDetails[notification.id] ? (
                        <>
                          {notificationDetails[notification.id].type === 'evaluation' && (
                            <>
                              {notificationDetails[notification.id].message && (
                                <div className="detail-item">
                                  <span className="detail-label">Details:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].message}</span>
                                </div>
                              )}
                              <div className="detail-item">
                                <span className="detail-label">Date:</span>
                                <span className="detail-value">{notificationDetails[notification.id].date}</span>
                              </div>
                            </>
                          )}
                          {notificationDetails[notification.id].type === 'assignment' && (
                            <>
                              {notificationDetails[notification.id].parcours && (
                                <div className="detail-item">
                                  <span className="detail-label">Parcours:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].parcours}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].startDate && (
                                <div className="detail-item">
                                  <span className="detail-label">Start Date:</span>
                                  <span className="detail-value">{new Date(notificationDetails[notification.id].startDate).toLocaleDateString()}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].endDate && (
                                <div className="detail-item">
                                  <span className="detail-label">End Date:</span>
                                  <span className="detail-value">{new Date(notificationDetails[notification.id].endDate).toLocaleDateString()}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].status && (
                                <div className="detail-item">
                                  <span className="detail-label">Status:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].status}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].message && (
                                <div className="detail-item">
                                  <span className="detail-label">Details:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].message}</span>
                                </div>
                              )}
                            </>
                          )}
                          {notificationDetails[notification.id].type === 'parcours' && (
                            <>
                              {notificationDetails[notification.id].description && (
                                <div className="detail-item">
                                  <span className="detail-label">Description:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].description}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].category && (
                                <div className="detail-item">
                                  <span className="detail-label">Category:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].category}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].department && (
                                <div className="detail-item">
                                  <span className="detail-label">Department:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].department}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].estimatedDuration && (
                                <div className="detail-item">
                                  <span className="detail-label">Duration:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].estimatedDuration} days</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].message && (
                                <div className="detail-item">
                                  <span className="detail-label">Details:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].message}</span>
                                </div>
                              )}
                            </>
                          )}
                          {notificationDetails[notification.id].type === 'checklist' && (
                            <>
                              {notificationDetails[notification.id].title && (
                                <div className="detail-item">
                                  <span className="detail-label">Title:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].title}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].status && (
                                <div className="detail-item">
                                  <span className="detail-label">Status:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].status}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].completionDate && (
                                <div className="detail-item">
                                  <span className="detail-label">Completed:</span>
                                  <span className="detail-value">{new Date(notificationDetails[notification.id].completionDate).toLocaleDateString()}</span>
                                </div>
                              )}
                              {notificationDetails[notification.id].message && (
                                <div className="detail-item">
                                  <span className="detail-label">Details:</span>
                                  <span className="detail-value">{notificationDetails[notification.id].message}</span>
                                </div>
                              )}
                            </>
                          )}
                          {notificationDetails[notification.id].type === 'general' && (
                            <>
                              <div className="detail-item">
                                <span className="detail-label">Message:</span>
                                <span className="detail-value">{notificationDetails[notification.id].message}</span>
                              </div>
                              <div className="detail-item">
                                <span className="detail-label">Date:</span>
                                <span className="detail-value">{notificationDetails[notification.id].date}</span>
                              </div>
                            </>
                          )}
                        </>
                      ) : (
                        <div className="detail-item">
                          <span className="detail-label">Loading...</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="notification-actions">
                    <button
                      onClick={async () => {
                        const newExpandedId = expandedNotification === notification.id ? null : notification.id;
                        setExpandedNotification(newExpandedId);
                        if (newExpandedId && !notificationDetails[notification.id]) {
                          await fetchNotificationDetails(notification);
                        }
                      }}
                      className="more-info-btn"
                    >
                      {expandedNotification === notification.id ? 'Show Less' : 'Show More'}
                    </button>
                    {!notification.read && (
                      <button
                        onClick={() => markAsRead(notification.id)}
                        className="mark-read-btn"
                      >
                        Mark as Read
                      </button>
                    )}
                    <button
                      onClick={() => deleteNotification(notification.id)}
                      className="delete-btn"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default NotificationsPage;
