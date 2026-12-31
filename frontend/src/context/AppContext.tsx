import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getApiBaseUrl, APP_CONFIG } from '../config';
import { setCsrfToken, setUnauthorizedHandler } from '../api/client';
import {
  attachmentApi,
  authApi,
  commentApi,
  healthApi,
  notificationsApi,
  preferencesApi,
  ticketApi,
  usersApi,
} from '../api/endpoints';
import type {
  AppNotification,
  Attachment,
  Ticket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  ToastMessage,
  User,
  UserRole,
  UserSettings,
} from '../types';
import { generateId } from '../utils/formatting';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'accent';
}

interface AppContextValue {
  apiBaseUrl: string;
  testApiHealth: () => Promise<{ ok: boolean; message: string }>;
  apiError: string | null;
  clearApiError: () => void;
  currentUser: User | null;
  users: User[];
  agents: User[];
  login: (email: string, password: string, remember?: boolean) => Promise<User>;
  register: (payload: { fullName: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { fullName: string; department: string; jobTitle: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  tickets: Ticket[];
  isLoadingTickets: boolean;
  refreshTickets: () => Promise<void>;
  loadTicketDetails: (id: string) => Promise<Ticket>;
  createTicket: (payload: {
    title: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    assignedToId?: string | null;
    pendingFiles?: { file: File; previewUrl?: string }[];
  }) => Promise<Ticket>;
  updateTicket: (
    id: string,
    payload: {
      title: string;
      description: string;
      category: TicketCategory;
      priority: TicketPriority;
      assignedToId?: string | null;
    }
  ) => Promise<Ticket>;
  transitionTicketStatus: (id: string, nextStatus: TicketStatus) => Promise<Ticket>;
  deleteTicket: (id: string) => Promise<void>;
  addComment: (ticketId: string, body: string) => Promise<void>;
  addReply: (ticketId: string, commentId: string, body: string) => Promise<void>;
  uploadAttachment: (
    ticketId: string,
    file: File,
    onProgress?: (pct: number) => void
  ) => Promise<Attachment>;
  deleteAttachment: (ticketId: string, attachmentId: string) => Promise<void>;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  settings: UserSettings;
  updateSettings: (next: UserSettings) => Promise<void>;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  confirmState: (ConfirmOptions & { resolve: (confirmed: boolean) => void }) | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (confirmed: boolean) => void;
}

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  compactTables: false,
  defaultPageSize: 10,
  notifications: {
    emailOnAssignment: true,
    emailOnStatusChange: true,
    emailOnComment: true,
    criticalAlerts: true,
    weeklyDigest: false,
  },
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<
    (ConfirmOptions & { resolve: (confirmed: boolean) => void }) | null
  >(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCsrfToken(null);
      setCurrentUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then((result) => {
        setCsrfToken(result.csrfToken);
        setCurrentUser(result.user);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setCsrfToken(null);
        setCurrentUser(null);
        if (error instanceof Error && 'status' in error && error.status !== 401) {
          setApiError(error.message);
        }
      });
    return () => controller.abort();
  }, []);

  const refreshTickets = useCallback(async () => {
    setIsLoadingTickets(true);
    setApiError(null);
    try {
      setTickets(await ticketApi.list());
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load tickets from API.';
      setApiError(message);
      throw error;
    } finally {
      setIsLoadingTickets(false);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      setNotifications(await notificationsApi.list());
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load notifications.';
      setApiError(message);
      addToast({ type: 'error', title: 'Could not refresh notifications', description: message });
    }
  }, [addToast]);

  useEffect(() => {
    if (!currentUser) {
      setTickets([]);
      setNotifications([]);
      setUsers([]);
      return;
    }

    const controller = new AbortController();
    ticketApi.list(undefined, controller.signal).then(setTickets).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setApiError(error instanceof Error ? error.message : 'Failed to load tickets.');
      }
    });
    notificationsApi.list(controller.signal).then(setNotifications).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setApiError(error instanceof Error ? error.message : 'Failed to load notifications.');
      }
    });
    preferencesApi.get(controller.signal).then(setSettings).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setApiError(error instanceof Error ? error.message : 'Failed to load preferences.');
      }
    });
    const directoryRequest =
      currentUser.role === 'ADMIN'
        ? usersApi.list(controller.signal)
        : currentUser.role === 'SUPPORT_AGENT'
          ? usersApi.listAgents(controller.signal)
          : Promise.resolve([currentUser]);
    directoryRequest.then(setUsers).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setApiError(error instanceof Error ? error.message : 'Failed to load users.');
      }
    });
    return () => controller.abort();
  }, [currentUser]);

  const testApiHealth = useCallback(async () => {
    try {
      const result = await healthApi.ready();
      return { ok: true, message: `API and PostgreSQL are connected (${result.status}).` };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : 'Unable to reach the API.',
      };
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const result = await authApi.login({ email, password });
    setCsrfToken(result.csrfToken);
    setCurrentUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(
    async (payload: { fullName: string; email: string; password: string }): Promise<User> => {
      const result = await authApi.register(payload);
      setCsrfToken(result.csrfToken);
      setCurrentUser(result.user);
      return result.user;
    },
    []
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setCsrfToken(null);
    setCurrentUser(null);
  }, []);

  const updateProfile = useCallback(
    async (payload: { fullName: string; department: string; jobTitle: string }) => {
      if (!currentUser) throw new Error('Sign in required.');
      const updated = await usersApi.updateMe({
        fullName: payload.fullName.trim(),
        department: payload.department.trim(),
        jobTitle: payload.jobTitle.trim(),
      });
      setCurrentUser(updated);
      setUsers((previous) => previous.map((user) => (user.id === updated.id ? updated : user)));
    },
    [currentUser]
  );

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await authApi.changePassword({ currentPassword, newPassword });
    setCsrfToken(null);
    setCurrentUser(null);
  }, []);

  const loadTicketDetails = useCallback(async (id: string): Promise<Ticket> => {
    const detailed = await ticketApi.get(id);
    setTickets((previous) => {
      const exists = previous.some((item) => item.id === id);
      return exists
        ? previous.map((ticket) => (ticket.id === id ? detailed : ticket))
        : [detailed, ...previous];
    });
    return detailed;
  }, []);

  const uploadAttachment = useCallback(
    async (
      ticketId: string,
      file: File,
      onProgress?: (pct: number) => void
    ): Promise<Attachment> => {
      if (!currentUser) throw new Error('You must be signed in to upload files.');
      onProgress?.(0);
      const presign = await attachmentApi.requestPresign(ticketId, {
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileSize: file.size,
      });
      await attachmentApi.uploadContent(ticketId, presign.attachment.id, file);
      const completed = await attachmentApi.completeUpload(ticketId, presign.attachment.id);
      onProgress?.(100);
      setTickets((previous) =>
        previous.map((ticket) =>
          ticket.id === ticketId
            ? { ...ticket, attachments: [...ticket.attachments, completed] }
            : ticket
        )
      );
      return completed;
    },
    [currentUser]
  );

  const createTicket = useCallback(
    async (payload: {
      title: string;
      description: string;
      category: TicketCategory;
      priority: TicketPriority;
      assignedToId?: string | null;
      pendingFiles?: { file: File; previewUrl?: string }[];
    }): Promise<Ticket> => {
      if (!currentUser) throw new Error('Sign in required to create a ticket.');
      let created = await ticketApi.create({
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        priority: payload.priority,
        assignedToId: payload.assignedToId || null,
      });
      setTickets((previous) => [created, ...previous]);
      for (const pending of payload.pendingFiles || []) {
        await uploadAttachment(created.id, pending.file);
      }
      if (payload.pendingFiles?.length) {
        created = await ticketApi.get(created.id);
        setTickets((previous) => previous.map((item) => (item.id === created.id ? created : item)));
      }
      return created;
    },
    [currentUser, uploadAttachment]
  );

  const updateTicket = useCallback(
    async (
      id: string,
      payload: {
        title: string;
        description: string;
        category: TicketCategory;
        priority: TicketPriority;
        assignedToId?: string | null;
      }
    ): Promise<Ticket> => {
      const updated = await ticketApi.update(id, payload);
      setTickets((previous) => previous.map((item) => (item.id === id ? updated : item)));
      return updated;
    },
    []
  );

  const transitionTicketStatus = useCallback(async (id: string, status: TicketStatus) => {
    const updated = await ticketApi.updateStatus(id, status);
    setTickets((previous) => previous.map((item) => (item.id === id ? updated : item)));
    void refreshNotifications();
    return updated;
  }, [refreshNotifications]);

  const deleteTicket = useCallback(async (id: string) => {
    await ticketApi.remove(id);
    setTickets((previous) => previous.filter((ticket) => ticket.id !== id));
  }, []);

  const addComment = useCallback(async (ticketId: string, body: string) => {
    const created = await commentApi.create(ticketId, body.trim());
    setTickets((previous) =>
      previous.map((ticket) =>
        ticket.id === ticketId
          ? { ...ticket, comments: [...ticket.comments, created] }
          : ticket
      )
    );
    void refreshNotifications();
  }, [refreshNotifications]);

  const addReply = useCallback(async (ticketId: string, commentId: string, body: string) => {
    const created = await commentApi.reply(commentId, body.trim());
    setTickets((previous) =>
      previous.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              comments: ticket.comments.map((comment) =>
                comment.id === commentId
                  ? { ...comment, replies: [...comment.replies, created] }
                  : comment
              ),
            }
          : ticket
      )
    );
    void refreshNotifications();
  }, [refreshNotifications]);

  const deleteAttachment = useCallback(async (ticketId: string, attachmentId: string) => {
    await attachmentApi.remove(attachmentId);
    setTickets((previous) =>
      previous.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              attachments: ticket.attachments.filter((attachment) => attachment.id !== attachmentId),
            }
          : ticket
      )
    );
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id ? { ...notification, read: true } : notification
        )
      );
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not update notification',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  }, [addToast]);

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((previous) => previous.map((notification) => ({ ...notification, read: true })));
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not update notifications',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  }, [addToast]);

  const updateSettings = useCallback(async (next: UserSettings) => {
    const saved = await preferencesApi.update(next);
    setSettings(saved);
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => setConfirmState({ ...options, resolve }));
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    setConfirmState((previous) => {
      previous?.resolve(confirmed);
      return null;
    });
  }, []);

  const agents = useMemo(
    () => users.filter((user) => user.role === 'SUPPORT_AGENT' || user.role === 'ADMIN'),
    [users]
  );
  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications]
  );

  const value: AppContextValue = {
    apiBaseUrl: getApiBaseUrl(),
    testApiHealth,
    apiError,
    clearApiError: () => setApiError(null),
    currentUser,
    users,
    agents,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    tickets,
    isLoadingTickets,
    refreshTickets,
    loadTicketDetails,
    createTicket,
    updateTicket,
    transitionTicketStatus,
    deleteTicket,
    addComment,
    addReply,
    uploadAttachment,
    deleteAttachment,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    settings,
    updateSettings,
    toasts,
    addToast,
    dismissToast,
    confirmState,
    confirm,
    resolveConfirm,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
