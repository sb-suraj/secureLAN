import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

import {
    encryptFile,
    decryptFile
} from "./encryptionService.js";

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const storageDirectory = path.resolve(
    currentDirectory,
    "../secure_storage"
);

export const saveEncryptedFile = async (buffer) => {
    await fs.mkdir(storageDirectory, { recursive: true });

    const storageKey = crypto.randomUUID() + ".enc";

    const {
        encrypted,
        iv,
        authTag
    } = encryptFile(buffer);

    const filePath = path.join(storageDirectory, storageKey);

    await fs.writeFile(filePath, encrypted, { flag: "wx" });

    return {
        storageKey,
        iv,
        authTag
    };
};

export const readDecryptedFile = async (storageKey, iv, authTag) => {
    const filePath = path.join(storageDirectory, storageKey);

    const encrypted = await fs.readFile(filePath);

    return decryptFile(encrypted, iv, authTag);
};

export const deleteStoredFile = async (storageKey) => {
    const filePath = path.join(storageDirectory, storageKey);

    await fs.unlink(filePath);
};