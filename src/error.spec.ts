import { expect, test } from '@rstest/core';
import { errorNamespace } from './error.js';

const UserErrors = errorNamespace('user');
const UserAuth = UserErrors.subnamespace('auth');

test('error.serialized', () => {
    // Define an error class
    const IncorrectPasswordError = UserAuth.define<{
        login: string;
    }>('INCORRECT_PASSWORD');

    // Throw and identify it
    try {
        throw new IncorrectPasswordError({
            login: 'test-login'
        });
    } catch (e: unknown) {
        expect(e instanceof IncorrectPasswordError).toBe(true);
        expect(IncorrectPasswordError.is(e)).toBe(true);
    }

    // Recognize a serialized error
    const error = new IncorrectPasswordError({
        login: 'test-login'
    });

    // { metadata: { }, code: "INCORRECT_PASSWORD" }
    const serializedError = error.serialized;

    expect(serializedError).toEqual({
        metadata: {},
        code: 'user.auth.INCORRECT_PASSWORD',
        details: {
            login: 'test-login'
        },
        message: '{"login":"test-login"}',
        name: 'user.auth.INCORRECT_PASSWORD'
    });

    expect(IncorrectPasswordError.matchesCode(serializedError.code)).toEqual(
        {}
    );
});

test('README', () => {
    // Define an error class
    const IncorrectPasswordError = UserAuth.define<{
        login: string;
    }>('INCORRECT_PASSWORD');

    // Throw and identify it
    try {
        expect(
            UserAuth.matchesCode(new IncorrectPasswordError({ login: '' }))
        ).toBe(true);
        const error = new IncorrectPasswordError(
            {
                login: 'test-login'
            },
            // optional cause can be passed in any error
            { cause: 42 }
        );
        throw error;
    } catch (e: unknown) {
        console.error(e);
        if (IncorrectPasswordError.is(e)) {
            console.log(`Incorrect password (${e.details.login})`);
        }
        expect(true).toBe(true);
    }
});

test('is() narrows to the concrete error class', () => {
    class AccountLockedError extends UserAuth.define<{ login: string }>(
        'ACCOUNT_LOCKED'
    ) {
        readonly retryAfter = 60;
    }
    const BaseLockedError = Object.getPrototypeOf(AccountLockedError);

    const error: unknown = new AccountLockedError({ login: 'test-login' });

    if (AccountLockedError.is(error)) {
        const retryAfter: number = error.retryAfter;
        const login: string = error.details.login;
        expect(retryAfter).toBe(60);
        expect(login).toBe('test-login');
    } else {
        throw new Error('expected AccountLockedError');
    }

    expect(AccountLockedError.is(new BaseLockedError({ login: '' }))).toBe(
        false
    );
    expect(BaseLockedError.is(error)).toBe(true);
    expect([error, new Error()].filter(AccountLockedError.is)).toEqual([error]);
});
