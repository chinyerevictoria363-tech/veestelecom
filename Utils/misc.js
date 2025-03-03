import crypto from "crypto";

export const nonceStr = crypto.randomBytes(16).toString("hex");

export const removeUndefined = obj => {
	Object.keys(obj).forEach(key => obj[key] === undefined && delete obj[key]);
	return obj;
};

export function stringToBase64(input) {
	return Buffer.from(input, "utf-8").toString("base64");
}

export function formatToYYYYMMDD(input) {
	const date = new Date(input);
	if (isNaN(date.getTime())) throw new Error("Invalid date");

	return date.toISOString().split("T")[0];
}

export const isValidDate = date => {
	const parsedDate = new Date(date);
	return !isNaN(parsedDate.getTime());
};

export const getValidDate = date => {
	const parsedDate = new Date(date);
	return isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
};

export function trimTrailingSpaces(str) {
	return str ? str.replace(/\s+$/, "") : undefined;
}
