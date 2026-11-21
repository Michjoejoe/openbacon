"use client";

import { createContext, useContext, type ReactNode } from "react";

// Lets the interface hide what a viewer can't do. The server checks the role as well.
const RoleContext = createContext<"admin" | "viewer">("admin");

export const RoleProvider = ({ role, children }: { role: "admin" | "viewer"; children: ReactNode }) => <RoleContext.Provider value={role}>{children}</RoleContext.Provider>;

export const useIsAdmin = () => useContext(RoleContext) === "admin";
