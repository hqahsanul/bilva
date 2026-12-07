import { customAlphabet } from "nanoid";

const alphabet = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const make = customAlphabet(alphabet, 16);

export const newId = (prefix: string) => `${prefix}_${make()}`;
