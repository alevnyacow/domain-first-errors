import { detailsFromUnknownData } from './details-from-unknown-data.js';
import type {
    ErrorProps,
    PlainPrimitivesObject,
    SerializedError
} from './types.js';

const defineErrorClass = <
    Details extends Record<string, unknown> = Record<string, unknown>,
    Metadata extends PlainPrimitivesObject = PlainPrimitivesObject
>(
    code: string,
    metadata: Metadata,
    errorProps?: Partial<ErrorProps<Metadata, Details>>
) => {
    const defaultErrorMessage: ErrorProps<Metadata, Details>['message'] = ({
        formattedDetails
    }) => JSON.stringify(formattedDetails);

    const defaultErrorName: ErrorProps<Metadata, Details>['name'] = ({
        code
    }) => code;

    const symbol = Symbol();

    class DomainFirstErrorBase extends Error {
        // a method rather than an arrow property: declaration emit drops generics from static arrow properties
        static matchesCode(target: unknown): Metadata | undefined {
            const codeFromTarget =
                typeof target === 'string'
                    ? target
                    : target &&
                        typeof target === 'object' &&
                        'code' in target &&
                        typeof target.code === 'string'
                      ? target.code
                      : '';
            if (code && codeFromTarget === code) {
                return metadata;
            }
        }

        static is<T extends abstract new (...args: any[]) => any>(
            this: T,
            target: unknown
        ): target is InstanceType<T> {
            if (typeof target !== 'object' || !target || !(symbol in target)) {
                return false;
            }
            // `this` is the calling (sub)class; it is missing when `is` is called detached (e.g. `errors.filter(Error.is)`)
            // biome-ignore lint/complexity/noThisInStatic: `this` must be the subclass `is` was called on
            return typeof this !== 'function' || target instanceof this;
        }

        static code = code;

        public readonly code: string;
        public readonly metadata: Metadata;

        constructor(
            public readonly details: Details & {
                [additionalKeys: string]: unknown;
            },
            options?: ErrorOptions
        ) {
            super(
                (errorProps?.message ?? defaultErrorMessage)({
                    code,
                    details,
                    formattedDetails: detailsFromUnknownData(details),
                    metadata
                }),
                options
            );

            this.code = code;
            this.name = (errorProps?.name ?? defaultErrorName)({
                code,
                metadata
            });
            this.metadata = metadata;

            Object.defineProperty(this, symbol, { value: true });
        }

        get formattedDetails(): PlainPrimitivesObject {
            return detailsFromUnknownData(this.details);
        }

        get serialized(): SerializedError<Metadata> {
            return {
                metadata,
                message: this.message,
                name: this.name,
                details: detailsFromUnknownData(this.details),
                code
            };
        }
    }

    return DomainFirstErrorBase;
};

export const errorNamespace = (namespace: string) => {
    const subnamespace = (subnamespace: string) => {
        return errorNamespace(`${namespace}.${subnamespace}`);
    };
    const define = <
        Details extends Record<string, unknown> = Record<string, unknown>
    >(
        code: string,
        errorProps?: Partial<ErrorProps<{}, Details>>
    ) => defineErrorClass<Details, {}>(`${namespace}.${code}`, {}, errorProps);

    const defineWithMetadata = <
        Details extends Record<string, unknown> = Record<string, unknown>,
        Metadata extends PlainPrimitivesObject = PlainPrimitivesObject
    >(
        code: string,
        metadata: Metadata,
        errorProps?: Partial<ErrorProps<Metadata, Details>>
    ) =>
        defineErrorClass<Details, Metadata>(
            `${namespace}.${code}`,
            metadata,
            errorProps
        );

    const matchesCode = (target: unknown) => {
        const code =
            typeof target === 'string'
                ? target
                : target &&
                    typeof target === 'object' &&
                    'code' in target &&
                    typeof target.code === 'string'
                  ? target.code
                  : '';

        return (code && code === namespace) || code.startsWith(`${namespace}.`);
    };

    return {
        subnamespace,
        define,
        defineWithMetadata,
        matchesCode
    };
};
