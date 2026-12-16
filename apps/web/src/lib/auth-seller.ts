import { apiRequest, tokenStore } from './api-client';

export type OtpPurpose = 'EMAIL' | 'PHONE';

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

export interface VerificationDocumentInput {
  docType: 'NID' | 'TRADE_LICENSE' | 'TIN' | 'OTHER';
  file: File;
}

export interface AdminVerificationSubmission {
  id: string;
  businessName?: string;
  ownerName?: string;
  status?: string;
  submittedAt?: string;
  documents?: Array<{
    id: string;
    docType: string;
    fileName?: string;
    url?: string;
  }>;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message: string;
  read?: boolean;
  isRead?: boolean;
  createdAt?: string;
}

export const authApi = {
  register: (payload: RegisterPayload) =>
    apiRequest<{ message?: string; userId?: string }>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }),

  resendOtp: (payload: ResendOtpPayload) =>
    apiRequest<{ message?: string }>('/auth/resend-otp', {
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

export const sellerApi = {
  getCategories: (lang: 'bn' | 'en') =>
    apiRequest<Array<{ id: string; nameEn: string; nameBn: string }>>(
      `/categories?lang=${lang}`,
    ),

  registerBusiness: (payload: RegisterBusinessPayload) =>
    apiRequest<{ id?: string; status?: string }>('/seller/business', {
      method: 'POST',
      body: payload,
    }),

  getOwnBusiness: () => apiRequest<unknown>('/seller/business'),

  uploadVerificationDocuments: (
    items: VerificationDocumentInput[],
    idempotencyKey?: string,
  ) => {
    const formData = new FormData();
    items.forEach((item, idx) => {
      formData.append(`documents[${idx}][docType]`, item.docType);
      formData.append(`documents[${idx}][file]`, item.file);
    });
    return apiRequest<{ submissionId?: string; status?: string }>(
      '/seller/verification/documents',
      {
        method: 'POST',
        body: formData,
        idempotencyKey,
      },
    );
  },

  getVerificationStatus: () =>
    apiRequest<{ status?: string; rejectionReason?: string }>(
      '/seller/verification/status',
    ),
};

export const adminApi = {
  listPendingVerifications: () =>
    apiRequest<AdminVerificationSubmission[]>('/admin/verifications?status=PENDING'),

  approveVerification: (submissionId: string, idempotencyKey?: string) =>
    apiRequest<void>(`/admin/verifications/${submissionId}/approve`, {
      method: 'POST',
      idempotencyKey,
    }),

  rejectVerification: (
    submissionId: string,
    reason: string,
    idempotencyKey?: string,
  ) =>
    apiRequest<void>(`/admin/verifications/${submissionId}/reject`, {
      method: 'POST',
      body: { reason },
      idempotencyKey,
    }),
};

export const notificationsApi = {
  list: () => apiRequest<NotificationItem[]>('/notifications'),

  markRead: (id: string) =>
    apiRequest<void>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
};
