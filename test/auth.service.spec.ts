import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import {
  Test,
  type TestingModule,
} from '@nestjs/testing';

import {
  AuthService,
} from '../src/auth/auth.service';

import {
  CustomersService,
} from '../src/customers/customers.service';

import {
  PasswordService,
} from '../src/auth/services/password.service';

import {
  SessionService,
} from '../src/auth/services/session.service';

describe('AuthService', () => {
  let service: AuthService;
  let moduleRef: TestingModule;

  const customer = {
    id: 'customer-1',
    firstName: 'Example',
    lastName: 'Customer',
    email: 'customer@example.com',
    emailVerifiedAt: null,
  };

  const registration = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    password: 'An-example-password-2026!',
  };

  const login = {
    email: registration.email,
    password: registration.password,
  };

  const passwordHash = 'secure-password-hash';

  const session = {
    token: 'example-session-token',
    expiresAt: new Date(
      Date.now() + 60_000,
    ),
  };

  const customersMock = {
    create: jest.fn(),
    findCredentialsByEmail: jest.fn(),
  };

  const passwordMock = {
    hash: jest.fn(),
    verify: jest.fn(),
  };

  const sessionMock = {
    create: jest.fn(),
    revoke: jest.fn(),
  };

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,

        {
          provide: CustomersService,
          useValue: customersMock,
        },

        {
          provide: PasswordService,
          useValue: passwordMock,
        },

        {
          provide: SessionService,
          useValue: sessionMock,
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  beforeEach(() => {
    jest.resetAllMocks();

    passwordMock.hash
      .mockResolvedValue(passwordHash);

    customersMock.create
      .mockResolvedValue(customer);

    sessionMock.create
      .mockResolvedValue(session);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('registers a customer and issues a session', async () => {
    const result =
      await service.register(registration);

    expect(result).toEqual({
      customer,
      session,
    });

    expect(
      passwordMock.hash,
    ).toHaveBeenCalledWith(
      registration.password,
    );

    expect(
      customersMock.create,
    ).toHaveBeenCalledWith({
      firstName: registration.firstName,
      lastName: registration.lastName,
      email: registration.email,
      passwordHash,
    });

    expect(
      sessionMock.create,
    ).toHaveBeenCalledWith(customer.id);
  });

  it('does not pass plaintext passwords to CustomersService', async () => {
    await service.register(registration);

    expect(
      customersMock.create,
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({
        password: registration.password,
      }),
    );
  });

  it('handles duplicate customer registrations', async () => {
    customersMock.create
      .mockRejectedValueOnce(
        new ConflictException(
          'An account with this email already exists.',
        ),
      );

    await expect(
      service.register(registration),
    ).rejects.toThrow(ConflictException);

    expect(
      sessionMock.create,
    ).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce({
        ...customer,
        passwordHash,
      });

    passwordMock.verify
      .mockResolvedValueOnce(true);

    const result = await service.login(login);

    expect(result).toEqual({
      customer,
      session,
    });

    expect(
      passwordMock.verify,
    ).toHaveBeenCalledWith(
      login.password,
      passwordHash,
    );

    expect(
      sessionMock.create,
    ).toHaveBeenCalledWith(customer.id);
  });

  it('never exposes the password hash during login', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce({
        ...customer,
        passwordHash,
      });

    passwordMock.verify
      .mockResolvedValueOnce(true);

    const result = await service.login(login);

    expect(
      result.customer,
    ).not.toHaveProperty('passwordHash');
  });

  it('rejects incorrect passwords', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce({
        ...customer,
        passwordHash,
      });

    passwordMock.verify
      .mockResolvedValueOnce(false);

    await expect(
      service.login(login),
    ).rejects.toThrow(
      'Invalid email or password.',
    );

    expect(
      sessionMock.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects unknown customer accounts', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce(null);

    passwordMock.verify
      .mockResolvedValueOnce(false);

    await expect(
      service.login(login),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      sessionMock.create,
    ).not.toHaveBeenCalled();
  });

  it('performs password verification for unknown accounts', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce(null);

    passwordMock.verify
      .mockResolvedValueOnce(false);

    await expect(
      service.login(login),
    ).rejects.toThrow(
      'Invalid email or password.',
    );

    expect(
      passwordMock.verify,
    ).toHaveBeenCalledWith(
      login.password,
      expect.stringMatching(
        /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
      ),
    );
  });

  it('rejects unknown accounts even if dummy verification succeeds', async () => {
    customersMock.findCredentialsByEmail
      .mockResolvedValueOnce(null);

    passwordMock.verify
      .mockResolvedValueOnce(true);

    await expect(
      service.login(login),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      sessionMock.create,
    ).not.toHaveBeenCalled();
  });

  it('revokes the session during logout', async () => {
    await service.logout(session.token);

    expect(
      sessionMock.revoke,
    ).toHaveBeenCalledWith(session.token);
  });
});