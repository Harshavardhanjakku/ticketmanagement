import { apiRequest } from './client';
import { getApiBaseUrl } from '../config';
import {
  mapApiAttachment,
  mapApiComment,
  mapApiDashboardSummary,
  mapApiReply,
  mapApiTicket,
  mapApiUser,
  sanitizeRemoteUrl,
  toApiCategory,
} from './adapters';
import type {
  Attachment,
  Comment,
  CommentReply,
  DashboardSummary,
  Ticket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  User,
  UserSettings,
  AppNotification,
} from '../types';

export interface AuthSessionResult {
  user: User;
  csrfToken: string | null;
}

export const authApi = {
  register: async (payload: {
    fullName: string;
    email: string;
    password: string;
    department?: string;
    jobTitle?: string;
  }): Promise<AuthSessionResult> => {
    const data = await apiRequest<{ user: Record<string, unknown>; csrf_token?: string }>(
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: {
          full_name: payload.fullName,
          email: payload.email,
          password: payload.password,
          department: payload.department,
          job_title: payload.jobTitle,
        },
        skipAuth: true,
      }
    );
    return {
      user: mapApiUser(data.user),
      csrfToken: data.csrf_token || null,
    };
  },
  login: async (payload: { email: string; password: string }): Promise<AuthSessionResult> => {
    const data = await apiRequest<{ user: Record<string, unknown>; csrf_token?: string }>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: payload,
        skipAuth: true,
      }
    );
    return {
      user: mapApiUser(data.user),
      csrfToken: data.csrf_token || null,
    };
  },
  logout: () => apiRequest<Record<string, never>>('/api/v1/auth/logout', { method: 'POST' }),
  me: async (signal?: AbortSignal): Promise<AuthSessionResult> => {
    const data = await apiRequest<{ user: Record<string, unknown>; csrf_token?: string }>(
      '/api/v1/auth/me',
      { signal }
    );
    return {
      user: mapApiUser(data.user),
      csrfToken: data.csrf_token || null,
    };
  },
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<Record<string, never>>('/api/v1/auth/change-password', {
      method: 'POST',
      body: {
        current_password: payload.currentPassword,
        new_password: payload.newPassword,
      },
    }),
};

export const ticketApi = {
  list: async (params?: Record<string, string>, signal?: AbortSignal): Promise<Ticket[]> => {
    const merged = { page: '1', page_size: '100', ...(params || {}) };
    const query = `?${new URLSearchParams(merged).toString()}`;
    const data = await apiRequest<{ items?: Record<string, unknown>[] }>(
      `/api/v1/tickets${query}`,
      { signal }
    );
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.map(mapApiTicket);
  },
  get: async (id: string, signal?: AbortSignal): Promise<Ticket> => {
    const data = await apiRequest<{ ticket: Record<string, unknown> }>(
      `/api/v1/tickets/${encodeURIComponent(id)}`,
      { signal }
    );
    return mapApiTicket(data.ticket);
  },
  create: async (payload: {
    title: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    assignedToId?: string | null;
  }): Promise<Ticket> => {
    const data = await apiRequest<{ ticket: Record<string, unknown> }>('/api/v1/tickets', {
      method: 'POST',
      body: {
        title: payload.title,
        description: payload.description,
        category: toApiCategory(payload.category),
        priority: payload.priority,
        assigned_to: payload.assignedToId || null,
      },
    });
    return mapApiTicket(data.ticket);
  },
  update: async (
    id: string,
    payload: {
      title: string;
      description: string;
      category: TicketCategory;
      priority: TicketPriority;
      assignedToId?: string | null;
    }
  ): Promise<Ticket> => {
    const body: Record<string, unknown> = {
      title: payload.title,
      description: payload.description,
      category: toApiCategory(payload.category),
      priority: payload.priority,
    };
    if (payload.assignedToId !== undefined) {
      body.assigned_to = payload.assignedToId;
    }
    const data = await apiRequest<{ ticket: Record<string, unknown> }>(
      `/api/v1/tickets/${encodeURIComponent(id)}`,
      { method: 'PUT', body }
    );
    return mapApiTicket(data.ticket);
  },
  updateStatus: async (id: string, status: TicketStatus): Promise<Ticket> => {
    const data = await apiRequest<{ ticket: Record<string, unknown> }>(
      `/api/v1/tickets/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { status } }
    );
    return mapApiTicket(data.ticket);
  },
  remove: (id: string) =>
    apiRequest<Record<string, never>>(`/api/v1/tickets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const commentApi = {
  list: async (ticketId: string, signal?: AbortSignal): Promise<Comment[]> => {
    const data = await apiRequest<{ comments?: Record<string, unknown>[] }>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}/comments`,
      { signal }
    );
    return (Array.isArray(data?.comments) ? data.comments : []).map(mapApiComment);
  },
  create: async (ticketId: string, content: string): Promise<Comment> => {
    const data = await apiRequest<{ comment: Record<string, unknown> }>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}/comments`,
      { method: 'POST', body: { content } }
    );
    return mapApiComment(data.comment);
  },
  reply: async (commentId: string, content: string): Promise<CommentReply> => {
    const data = await apiRequest<{ reply: Record<string, unknown> }>(
      `/api/v1/comments/${encodeURIComponent(commentId)}/replies`,
      { method: 'POST', body: { content } }
    );
    return mapApiReply(data.reply);
  },
};

export const attachmentApi = {
  requestPresign: async (
    ticketId: string,
    payload: { fileName: string; fileType: string; fileSize: number }
  ) => {
    const data = await apiRequest<{
      attachment: Record<string, unknown>;
      upload: { mode?: string };
    }>(`/api/v1/tickets/${encodeURIComponent(ticketId)}/attachments/presign`, {
      method: 'POST',
      body: {
        filename: payload.fileName,
        content_type: payload.fileType,
        file_size: payload.fileSize,
      },
    });
    return {
      attachment: mapApiAttachment(data.attachment),
      mode: data.upload?.mode || 'database',
    };
  },
  uploadContent: async (ticketId: string, attachmentId: string, file: File): Promise<void> => {
    const formData = new FormData();
    formData.append('file', file, file.name);
    await apiRequest<Record<string, never>>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}/attachments/${encodeURIComponent(attachmentId)}/content`,
      { method: 'PUT', body: formData }
    );
  },
  completeUpload: async (ticketId: string, attachmentId: string): Promise<Attachment> => {
    const data = await apiRequest<{ attachment: Record<string, unknown> }>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}/attachments/complete`,
      { method: 'POST', body: { attachment_id: attachmentId } }
    );
    return mapApiAttachment(data.attachment);
  },
  list: async (ticketId: string, signal?: AbortSignal): Promise<Attachment[]> => {
    const data = await apiRequest<{ attachments?: Record<string, unknown>[] }>(
      `/api/v1/tickets/${encodeURIComponent(ticketId)}/attachments`,
      { signal }
    );
    return (Array.isArray(data?.attachments) ? data.attachments : []).map(mapApiAttachment);
  },
  getDownloadUrl: async (attachmentId: string): Promise<{ downloadUrl: string | undefined }> => {
    const data = await apiRequest<{ download_url?: string }>(
      `/api/v1/attachments/${encodeURIComponent(attachmentId)}/download`
    );
    const rawUrl = sanitizeRemoteUrl(data?.download_url);
    return {
      downloadUrl: rawUrl?.startsWith('/') ? `${getApiBaseUrl()}${rawUrl}` : rawUrl,
    };
  },
  remove: (attachmentId: string) =>
    apiRequest<Record<string, never>>(`/api/v1/attachments/${encodeURIComponent(attachmentId)}`, {
      method: 'DELETE',
    }),
};

export const preferencesApi = {
  get: async (signal?: AbortSignal): Promise<UserSettings> => {
    const data = await apiRequest<{ preferences: Record<string, unknown> }>(
      '/api/v1/users/me/preferences',
      { signal }
    );
    const raw = data.preferences;
    const notificationPrefs = raw.notifications as Record<string, unknown>;
    return {
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      compactTables: raw.compactTables === true,
      defaultPageSize: Number(raw.defaultPageSize ?? 10),
      notifications: {
        emailOnAssignment: notificationPrefs.emailOnAssignment === true,
        emailOnStatusChange: notificationPrefs.emailOnStatusChange === true,
        emailOnComment: notificationPrefs.emailOnComment === true,
        criticalAlerts: notificationPrefs.criticalAlerts === true,
        weeklyDigest: notificationPrefs.weeklyDigest === true,
      },
    };
  },
  update: async (settings: UserSettings): Promise<UserSettings> => {
    const data = await apiRequest<{ preferences: Record<string, unknown> }>(
      '/api/v1/users/me/preferences',
      {
        method: 'PUT',
        body: settings,
      }
    );
    const raw = data.preferences;
    const notificationPrefs = raw.notifications as Record<string, unknown>;
    return {
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      compactTables: raw.compactTables === true,
      defaultPageSize: Number(raw.defaultPageSize ?? 10),
      notifications: {
        emailOnAssignment: notificationPrefs.emailOnAssignment === true,
        emailOnStatusChange: notificationPrefs.emailOnStatusChange === true,
        emailOnComment: notificationPrefs.emailOnComment === true,
        criticalAlerts: notificationPrefs.criticalAlerts === true,
        weeklyDigest: notificationPrefs.weeklyDigest === true,
      },
    };
  },
};

export const notificationsApi = {
  list: async (signal?: AbortSignal): Promise<AppNotification[]> => {
    const data = await apiRequest<{ notifications?: Record<string, unknown>[] }>(
      '/api/v1/notifications',
      { signal }
    );
    return (data.notifications || []).map((item) => ({
      id: String(item.id ?? ''),
      title: String(item.title ?? ''),
      message: String(item.message ?? ''),
      type: item.type === 'STATUS' || item.type === 'COMMENT' || item.type === 'ASSIGNMENT' || item.type === 'ALERT'
        ? item.type
        : 'INFO',
      read: item.read === true,
      ticketId: typeof item.ticket_id === 'string' ? item.ticket_id : undefined,
      createdAt: String(item.created_at ?? ''),
    }));
  },
  markRead: (id: string) =>
    apiRequest(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/api/v1/notifications/read-all', { method: 'POST' }),
};

export const dashboardApi = {
  summary: async (signal?: AbortSignal): Promise<DashboardSummary> => {
    const data = await apiRequest<{ summary: Record<string, unknown> }>(
      '/api/v1/dashboard/summary',
      { signal }
    );
    return mapApiDashboardSummary(data.summary);
  },
  byStatus: async (signal?: AbortSignal) => {
    const data = await apiRequest<{ items: { key: TicketStatus; count: number }[] }>(
      '/api/v1/dashboard/by-status',
      { signal }
    );
    return data.items || [];
  },
  byPriority: async (signal?: AbortSignal) => {
    const data = await apiRequest<{ items: { key: TicketPriority; count: number }[] }>(
      '/api/v1/dashboard/by-priority',
      { signal }
    );
    return data.items || [];
  },
  byCategory: async (signal?: AbortSignal) => {
    const data = await apiRequest<{ items: { key: string; count: number }[] }>(
      '/api/v1/dashboard/by-category',
      { signal }
    );
    return data.items || [];
  },
  recent: async (signal?: AbortSignal): Promise<Ticket[]> => {
    const data = await apiRequest<{ items?: Record<string, unknown>[] }>(
      '/api/v1/dashboard/recent',
      { signal }
    );
    return (Array.isArray(data?.items) ? data.items : []).map(mapApiTicket);
  },
};

export const usersApi = {
  list: async (signal?: AbortSignal): Promise<User[]> => {
    const data = await apiRequest<{ users?: Record<string, unknown>[] }>('/api/v1/users', {
      signal,
    });
    return (Array.isArray(data?.users) ? data.users : []).map(mapApiUser);
  },
  listAgents: async (signal?: AbortSignal): Promise<User[]> => {
    const data = await apiRequest<{ agents?: Record<string, unknown>[] }>('/api/v1/users/agents', {
      signal,
    });
    return (Array.isArray(data?.agents) ? data.agents : []).map(mapApiUser);
  },
  get: async (id: string, signal?: AbortSignal): Promise<User> => {
    const data = await apiRequest<{ user: Record<string, unknown> }>(
      `/api/v1/users/${encodeURIComponent(id)}`,
      { signal }
    );
    return mapApiUser(data.user);
  },
  create: async (payload: {
    fullName: string;
    email: string;
    password: string;
    department: string;
    jobTitle: string;
    role: User['role'];
    isActive?: boolean;
  }): Promise<User> => {
    const data = await apiRequest<{ user: Record<string, unknown> }>('/api/v1/users', {
      method: 'POST',
      body: {
        full_name: payload.fullName,
        email: payload.email,
        password: payload.password,
        department: payload.department,
        job_title: payload.jobTitle,
        role: payload.role,
        is_active: payload.isActive ?? true,
      },
    });
    return mapApiUser(data.user);
  },
  update: async (
    id: string,
    payload: {
      fullName?: string;
      email?: string;
      department?: string;
      jobTitle?: string;
    }
  ): Promise<User> => {
    const body: Record<string, unknown> = {};
    if (payload.fullName !== undefined) body.full_name = payload.fullName;
    if (payload.email !== undefined) body.email = payload.email;
    if (payload.department !== undefined) body.department = payload.department;
    if (payload.jobTitle !== undefined) body.job_title = payload.jobTitle;
    const data = await apiRequest<{ user: Record<string, unknown> }>(
      `/api/v1/users/${encodeURIComponent(id)}`,
      { method: 'PUT', body }
    );
    return mapApiUser(data.user);
  },
  changeRole: async (id: string, role: User['role']): Promise<User> => {
    const data = await apiRequest<{ user: Record<string, unknown> }>(
      `/api/v1/users/${encodeURIComponent(id)}/role`,
      { method: 'PATCH', body: { role } }
    );
    return mapApiUser(data.user);
  },
  changeStatus: async (id: string, isActive: boolean): Promise<User> => {
    const data = await apiRequest<{ user: Record<string, unknown> }>(
      `/api/v1/users/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { is_active: isActive } }
    );
    return mapApiUser(data.user);
  },
  updateMe: async (payload: {
    fullName: string;
    department: string;
    jobTitle: string;
  }): Promise<User> => {
    const data = await apiRequest<{ user: Record<string, unknown> }>('/api/v1/users/me', {
      method: 'PUT',
      body: {
        full_name: payload.fullName,
        department: payload.department,
        job_title: payload.jobTitle,
      },
    });
    return mapApiUser(data.user);
  },
};

export const healthApi = {
  health: () => apiRequest<{ status: string }>('/api/v1/health', { skipAuth: true }),
  ready: () => apiRequest<{ status: string; database?: string }>('/api/v1/ready', { skipAuth: true }),
};
