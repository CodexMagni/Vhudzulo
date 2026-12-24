import { Building2, HardHat, Home, KeyRound, Search, UserPlus } from "lucide-react";

/** What a person can choose to be. Nothing here gives access: each choice only opens the right form. */
export const ROLES = [
  { key: "seeker", type: null, title: "Find a home", text: "Buy or rent", icon: Search },
  { key: "seller", type: "PRIVATE_SELLER", title: "Sell my own property", text: "Private seller", icon: Home },
  { key: "landlord", type: "PRIVATE_LANDLORD", title: "Rent out my own property", text: "Private landlord", icon: KeyRound },
  { key: "agency", type: null, title: "Set up an estate agency", text: "Manage agents and shared listings", icon: Building2 },
  { key: "agent", type: null, title: "Join an agency as an agent", text: "Your agency invites you", icon: UserPlus },
  { key: "developer", type: "DEVELOPER", title: "Advertise a new development", text: "Property developer", icon: HardHat },
] as const;
export type RoleKey = (typeof ROLES)[number]["key"];

export const roleForm = (key: RoleKey) => (key === "seeker" || key === "agent" ? `/welcome?as=${key}` : `/provide/start?as=${key}`);
