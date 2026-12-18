import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CustomerService } from './customer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { EmailOtpService } from '../auth/email-otp.service.js';

const addressView = {
  id: 'address-1',
  label: 'Home',
  recipient: 'Customer',
  phone: '+8801712345678',
  district: 'Sylhet',
  area: 'Zindabazar',
  line: 'House 10, Road 2',
  lat: 24.8949,
  lng: 91.8687,
  isDefault: true,
  createdAt: new Date('2026-12-18T10:00:00.000Z'),
  updatedAt: new Date('2026-12-18T10:00:00.000Z'),
};

describe('CustomerService delivery address requirements', () => {
  let service: CustomerService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'customer-1' }]),
      $executeRaw: vi.fn().mockResolvedValue(1),
      customerAddress: {
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'address-1',
          label: 'Home',
          recipient: 'Customer',
          phone: '+8801712345678',
          district: 'Sylhet',
          area: 'Zindabazar',
          line: 'House 10, Road 2',
          isDefault: true,
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => ({
          ...addressView,
          id: where.id,
          ...data,
        })),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    prisma = {
      $queryRaw: vi.fn().mockResolvedValue([addressView]),
      $transaction: vi.fn(async (callback: (client: unknown) => unknown) => callback(tx)),
    };
    service = new CustomerService(
      prisma as PrismaService,
      {} as UploadsService,
      {} as EmailOtpService,
    );
  });

  it('creates the first address as default and normalizes a Bangladesh phone number', async () => {
    const result = await service.createAddress('customer-1', {
      label: ' Home ',
      recipient: ' Customer ',
      phone: '01712345678',
      district: ' Sylhet ',
      area: ' Zindabazar ',
      line: ' House 10, Road 2 ',
      lat: 24.8949,
      lng: 91.8687,
      isDefault: false,
    });

    expect(tx.customerAddress.count).toHaveBeenCalledWith({
      where: { userId: 'customer-1', deletedAt: null },
    });
    expect(tx.customerAddress.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'customer-1',
        label: 'Home',
        recipient: 'Customer',
        phone: '+8801712345678',
        district: 'Sylhet',
        area: 'Zindabazar',
        line: 'House 10, Road 2',
        isDefault: true,
      }),
    });
    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalled();
    expect(result.id).toBe('address-1');
  });

  it('rejects an eleventh active address without creating a row', async () => {
    tx.customerAddress.count.mockResolvedValue(10);
    await expect(service.createAddress('customer-1', {
      recipient: 'Customer',
      phone: '01712345678',
      district: 'Sylhet',
      area: 'Zindabazar',
      line: 'House 10',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.customerAddress.create).not.toHaveBeenCalled();
  });

  it('requires latitude and longitude together', async () => {
    await expect(service.createAddress('customer-1', {
      recipient: 'Customer',
      phone: '01712345678',
      district: 'Sylhet',
      area: 'Zindabazar',
      line: 'House 10',
      lat: 24.9,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('hides another customer address as not found on update', async () => {
    tx.customerAddress.findFirst.mockResolvedValue(null);
    await expect(service.updateAddress('customer-1', 'another-users-address', {
      recipient: 'Changed recipient',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.customerAddress.update).not.toHaveBeenCalled();
  });

  it('promotes another active address when the current default is unset', async () => {
    tx.customerAddress.findFirst
      .mockResolvedValueOnce({ ...addressView, isDefault: true })
      .mockResolvedValueOnce({ id: 'address-2' });
    prisma.$queryRaw.mockResolvedValue([{ ...addressView, isDefault: false }]);

    await service.updateAddress('customer-1', 'address-1', { isDefault: false });

    expect(tx.customerAddress.update).toHaveBeenCalledWith({
      where: { id: 'address-1' },
      data: { isDefault: false },
    });
    expect(tx.customerAddress.update).toHaveBeenCalledWith({
      where: { id: 'address-2' },
      data: { isDefault: true },
    });
  });

  it('soft-deletes a default address and promotes the oldest remaining one', async () => {
    tx.customerAddress.findFirst
      .mockResolvedValueOnce({ ...addressView, isDefault: true })
      .mockResolvedValueOnce({ id: 'address-2' });

    await service.deleteAddress('customer-1', 'address-1');

    expect(tx.customerAddress.update).toHaveBeenCalledWith({
      where: { id: 'address-1' },
      data: { deletedAt: expect.any(Date), isDefault: false },
    });
    expect(tx.customerAddress.update).toHaveBeenCalledWith({
      where: { id: 'address-2' },
      data: { isDefault: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
