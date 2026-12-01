import { z } from 'zod';
import { optional, required } from './text';

export const Profile = z.object({ name: z.string(), email: z.string(), phone: z.string().nullable() });
export type Profile = z.infer<typeof Profile>;

export const ProfileUpdate = z.object({ name: required(100), phone: optional(30) }).partial();
export type ProfileUpdate = z.input<typeof ProfileUpdate>;

export const AddressInput = z.object({
  recipientName: required(100),
  phone: required(30),
  line1: required(200),
  line2: optional(200).optional(),
  // District (kecamatan). Optional so Addresses saved before it existed stay valid; the storefront form asks for it.
  district: optional(100).optional(),
  city: required(100),
  region: required(100),
  postalCode: required(20),
  // A note for the courier.
  note: optional(300).optional(),
});
export type AddressInput = z.input<typeof AddressInput>;
export const AddressUpdate = AddressInput.partial();

// A saved Address: the parsed input fields, every one present (line2 may be null), plus its id.
// A response schema: it documents the API and drives the contract test; nothing parses a real response with it.
export const Address = z.object({
  id: z.string(),
  recipientName: z.string(),
  phone: z.string(),
  line1: z.string(),
  line2: z.string().nullable(),
  district: z.string().nullable(),
  city: z.string(),
  region: z.string(),
  postalCode: z.string(),
  note: z.string().nullable(),
});
export type Address = z.infer<typeof Address>;
