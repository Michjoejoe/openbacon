// Results are never shown for groups smaller than this, so no one can be identified.
// It is also the floor on organizations.min_group_size in the database; an organisation
// may raise it, never lower it. Plain constant, safe to import from client and server.
export const MIN_GROUP_SIZE = 5;
