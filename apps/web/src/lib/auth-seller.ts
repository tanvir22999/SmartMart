import { API_ORIGIN, ApiError, apiRequest, tokenStore } from './api-client';

export type OtpPurpose = 'EMAIL' | 'PHONE' | 'EMAIL_CHANGE' | 'PHONE_CHANGE';

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  ageConfirmed: boolean;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
}

export interface VerifyOtpPayload {
  purpose: OtpPurpose;
  target: string;
  code: string;
}

export interface ResendOtpPayload {
  purpose: OtpPurpose;
  target: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterBusinessPayload {
  ownerName: string;
  businessName: string;
  businessEmail: string;
  businessPhone: string;
  addressLine: string;
  district: string;
  area: string;
  latitude: number;
  longitude: number;
  categoryId: string;
  acceptAgreement: boolean;
}

export type VerificationDocType =
  | 'TRADE_LICENCE'
  | 'OWNER_NID'
  | 'SHOP_PHOTO'
  | 'TIN_BIN'
  | 'OTHER';

export interface VerificationDocumentInput {
  type: VerificationDocType;
  file: File;
}

export interface VerificationSubmitInput {
  tradeLicenceNo: string;
  tinBin?: string;
  registrationNo?: string;
  documents: VerificationDocumentInput[];
}

export interface AdminVerificationSubmission {
  id: string;
  businessName?: string;
  ownerName?: string;
  nameFlagged?: boolean;
  status?: string;
  submittedAt?: string;
  documents?: Array<{ id: string; type: string }>;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message: string;
  read?: boolean;
  isRead?: boolean;
  createdAt?: string;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  current: boolean;
}

export const authApi = {
  /** Always succeeds with the same message, whether or not the account exists. */
  forgotPassword: (identifier: string) =>
    apiRequest<{ message: string; expiresInSeconds: number }>('/auth/password/forgot', {
      method: 'POST',
      body: { identifier },
      skipAuthRefresh: true,
    }),

  resetPassword: (payload: { identifier: string; code: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/password/reset', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string; otherSessionsRevoked: number }>('/auth/password/change', {
      method: 'POST',
      body: payload,
    }),

  listSessions: () => apiRequest<{ items: SessionInfo[] }>('/auth/sessions'),

  revokeSession: (id: string) =>
    apiRequest<{ message: string }>(`/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  register: (payload: RegisterPayload) =>
    apiRequest<{
      message?: string;
      userId?: string;
      emailDeliveryStatus?: 'SENT' | 'FAILED';
      phoneDeliveryStatus?: 'NOT_CONFIGURED' | 'DEV_LOG_ONLY';
    }>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }),

  resendOtp: (payload: ResendOtpPayload) =>
    apiRequest<{
      message?: string;
      deliveryStatus?: 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DEV_LOG_ONLY';
    }>('/auth/resend-otp', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }),

  verifyOtp: (payload: VerifyOtpPayload) =>
    apiRequest<{ message?: string }>('/auth/verify-otp', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }),

  async login(payload: LoginPayload) {
    const res = await apiRequest<{ accessToken: string; user?: unknown }>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });
    if (res.accessToken) {
      tokenStore.set(res.accessToken);
    }
    return res;
  },

  async logout() {
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' });
    } finally {
      tokenStore.set(null);
    }
  },
};

type SellerCategoryNode = {
  id: string;
  nameEn: string;
  nameBn: string;
  children?: SellerCategoryNode[];
};

export const sellerApi = {
  getCategories: async (lang: 'bn' | 'en') => {
    const tree = await apiRequest<SellerCategoryNode[]>(`/categories?lang=${lang}`);
    const flattened: Array<{ id: string; nameEn: string; nameBn: string; depth: number }> = [];
    const visit = (nodes: SellerCategoryNode[], depth: number) => {
      for (const node of nodes) {
        flattened.push({ id: node.id, nameEn: node.nameEn, nameBn: node.nameBn, depth });
        visit(node.children ?? [], depth + 1);
      }
    };
    visit(tree, 0);
    return flattened;
  },

  registerBusiness: (payload: RegisterBusinessPayload) =>
    apiRequest<{ id?: string; status?: string }>('/seller/business', {
      method: 'POST',
      body: payload,
    }),

  getOwnBusiness: () => apiRequest<unknown>('/seller/business'),

  /** Upload each file privately, then submit them for review. */
  async submitVerification(input: VerificationSubmitInput) {
    const documents: Array<{ fileId: string; type: VerificationDocType }> = [];
    for (const item of input.documents) {
      const upload = await apiRequest<{ fileId: string }>('/uploads', {
        method: 'POST',
        body: { mime: item.file.type, size: item.file.size },
      });
      await apiRequest(`/uploads/${upload.fileId}/content`, {
        method: 'PUT',
        body: item.file,
      });
      documents.push({ fileId: upload.fileId, type: item.type });
    }
    return apiRequest<{ id: string; status: string }>('/seller/verification', {
      method: 'POST',
      body: {
        tradeLicenceNo: input.tradeLicenceNo,
        tinBin: input.tinBin || undefined,
        registrationNo: input.registrationNo || undefined,
        documents,
      },
    });
  },

  /** A seller who has not submitted yet gets status UNSUBMITTED. */
  async getVerificationStatus(): Promise<{
    status: string;
    rejectionReason?: string;
  }> {
    try {
      const res = await apiRequest<{ status: string; reason?: string | null }>(
        '/seller/verification',
      );
      return { status: res.status, rejectionReason: res.reason ?? undefined };
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return { status: 'UNSUBMITTED' };
      }
      throw err;
    }
  },
};

export const adminApi = {
  async listPendingVerifications(): Promise<AdminVerificationSubmission[]> {
    const list = await apiRequest<{
      items: Array<{
        id: string;
        createdAt: string;
        seller: { businessName: string; nameFlagged: boolean };
      }>;
    }>('/admin/verifications?status=PENDING');

    return Promise.all(
      list.items.map(async (item) => {
        const detail = await apiRequest<{
          documents: Array<{ id: string; type: string }>;
          seller: { ownerName: string | null };
        }>(`/admin/verifications/${item.id}`);
        return {
          id: item.id,
          businessName: item.seller.businessName,
          nameFlagged: item.seller.nameFlagged,
          ownerName: detail.seller.ownerName ?? undefined,
          submittedAt: item.createdAt,
          documents: detail.documents,
        };
      }),
    );
  },

  /** Short-lived link; each request is written to the audit log. */
  async documentUrl(verificationId: string, documentId: string) {
    const link = await apiRequest<{ url: string }>(
      `/admin/verifications/${verificationId}/documents/${documentId}/link`,
    );
    return `${API_ORIGIN}${link.url}`;
  },

  approveVerification: (id: string) =>
    apiRequest<void>(`/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: { decision: 'APPROVE' },
    }),

  rejectVerification: (id: string, reason: string) =>
    apiRequest<void>(`/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: { decision: 'REJECT', reason },
    }),
};

export const notificationsApi = {
  list: () => apiRequest<NotificationItem[]>('/notifications'),

  markRead: (id: string) =>
    apiRequest<void>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
};
