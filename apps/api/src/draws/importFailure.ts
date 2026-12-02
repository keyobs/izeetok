export const describeImportFailure = (error: unknown): string => {
  const hints: Record<string, string> = {
    ENOENT: 'CSV file not found. Check the committed file or the supplied path.',
    P2028: 'Import transaction expired or could not start. Check database latency and availability.',
    P1000: 'Database authentication failed. Check the direct connection credentials.',
    '28P01': 'Database authentication failed. Check the direct connection credentials.',
    P1001: 'Database is unreachable. Check the direct connection endpoint.',
    ECONNREFUSED: 'Database connection was refused. Check the direct connection endpoint.',
    ETIMEDOUT: 'Database connection timed out. Check database availability.',
    ENOTFOUND: 'Database hostname could not be resolved. Check the direct connection endpoint.',
    P1011: 'Database TLS connection failed. Check the provider connection URL and certificate configuration.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'Database TLS certificate could not be verified.',
    SELF_SIGNED_CERT_IN_CHAIN: 'Database TLS certificate chain could not be verified.',
    CERT_HAS_EXPIRED: 'Database TLS certificate has expired.',
    P2010: 'A database SQL statement was rejected. Check database schema and constraints.',
    P2024: 'Database connection pool acquisition timed out.',
    P2021: 'A required table is missing. Apply migrations to the same database used by the import.',
    P2022: 'A required column is missing. Apply migrations to the same database used by the import.',
    '42P01': 'A required table is missing. Apply migrations to the same database used by the import.',
    P2002: 'Official draw identifiers or dates conflict with existing records.',
    '23505': 'Official draw identifiers or dates conflict with existing records.',
  };
  let current = error;
  for (let depth = 0; depth < 5; depth++) {
    if (typeof current !== 'object' || current === null) break;
    if ('code' in current && typeof current.code === 'string' && Object.hasOwn(hints, current.code)) {
      return `Official draw import failed [${current.code}]. ${hints[current.code]}`;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  // Driver messages and metadata can contain connection URLs or credentials.
  return 'Official draw import failed. Check CSV validity, database connectivity/TLS and applied migrations.';
};
