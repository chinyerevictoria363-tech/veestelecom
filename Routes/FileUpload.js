import express from "express";
import cloudinary from "cloudinary";
import fs from "fs";
import dotenv from "dotenv";
import {
	ErrorResponse,
	getUniquePasscode,
} from "../Middlewares/ClassExports.cjs";
import { UserActive, UserAuth, UserNonApiAuth } from "../Middlewares/Auth.js";
import EnvAlt from "../Models/EnvAlt.js";
dotenv.config();
const router = express.Router();

// Upload image to cloudinary
cloudinary.v2.config({
	cloud_name: process.env.CLOUDINARY_NAME,
	api_key: process.env.CLOUDINARY_KEY,
	api_secret: process.env.CLOUDINARY_SECRET,
});

let cloudinaryFetcher = async () => {
	let envAltMain = await EnvAlt.find({}),
		envAlt = envAltMain[0];

	cloudinary.v2.config({
		cloud_name: envAlt?.cloudinaryName || process.env.CLOUDINARY_NAME,
		api_key: envAlt?.cloudinaryKey || process.env.CLOUDINARY_KEY,
		api_secret: envAlt?.cloudinarySecret || process.env.CLOUDINARY_SECRET,
	});
};

let uploadFunction = async (req, res) => {
	try {
		await cloudinaryFetcher();
		if (!req.files || Object.keys(req.files).length === 0)
			return ErrorResponse(res, 400, "Please include a file", "file");
		// console.log({ files: req?.files?.file });
		var file = req.files.file;
		if (!file) return ErrorResponse(res, 400, "File required", "file");
		var reFile = [];

		if (Array.isArray(file))
			for (let i = 0; i < file?.length; i++) {
				if (file?.[i]?.mimetype.split("/")[0] !== "image") {
					if (file?.[i]?.mimetype.split("/")[0] !== "video") {
						removeTmp(file?.[i]?.tempFilePath);
						if (reFile?.length > 0) {
							for (let i = 0; i < reFile.length; i++) {
								try {
									await cloudinary.v2.uploader.destroy(reFile?.[i]?.id);
								} catch (error) {
									console.log({ imgErr: error.message });
								}
							}
						}
						return ErrorResponse(
							res,
							400,
							`${file?.[i]?.name}, ${
								file?.[i]?.mimetype.split("/")[0] === "video"
									? "Video"
									: "Image"
							} format not supported...", "file`
						);
					}
				}

				try {
					let name = file?.[i]?.name?.split(".");
					// console.log({ name, file: file?.[i] });
					let result = await cloudinary.v2.uploader.upload(
						file?.[i]?.tempFilePath,
						{
							folder: process?.env.AGENT_ACCOUNT_NAME?.split(" ").join(""),
							resource_type: file?.[i]?.mimetype.split("/")[0],
							public_id: `${name
								?.slice(0, name?.length - 1)
								?.join(".")}-${getUniquePasscode(5)}`,
						}
					);
					removeTmp(file?.[i]?.tempFilePath);
					reFile?.push({
						url: result?.secure_url,
						id: result?.public_id,
						type: result?.resource_type,
						format: result?.format,
						name: name?.slice(0, name?.length - 1)?.join("."),
					});
				} catch (error) {
					removeTmp(file?.[i]?.tempFilePath);
					if (reFile?.length > 0) {
						for (let i = 0; i < reFile.length; i++) {
							try {
								await cloudinary.v2.uploader.destroy(reFile?.[i]?.id);
							} catch (error) {
								console.log({ imgErr: error.message });
							}
						}
					}
					return ErrorResponse(res, 400, `Cloud: ${error.message}`, "file");
				}
			}
		else {
			if (file?.mimetype.split("/")[0] !== "image") {
				if (file?.mimetype.split("/")[0] !== "video") {
					removeTmp(file?.tempFilePath);
					if (reFile?.length > 0) {
						for (let i = 0; i < reFile.length; i++) {
							try {
								await cloudinary.v2.uploader.destroy(reFile?.[i]?.id);
							} catch (error) {
								console.log({ imgErr: error.message });
							}
						}
					}
					return ErrorResponse(
						res,
						400,
						`${file?.name}, ${
							file?.mimetype.split("/")[0] === "video" ? "Video" : "Image"
						} format not supported...", "file`
					);
				}
			}

			try {
				let name = file?.name?.split(".");
				// console.log({ name, file: file?.[i] });
				let result = await cloudinary.v2.uploader.upload(file?.tempFilePath, {
					folder: process?.env.AGENT_ACCOUNT_NAME?.split(" ").join(""),
					resource_type: file?.mimetype.split("/")[0],
					public_id: `${name
						?.slice(0, name?.length - 1)
						?.join(".")}-${getUniquePasscode(5)}`,
				});
				removeTmp(file?.tempFilePath);
				reFile?.push({
					url: result?.secure_url,
					id: result?.public_id,
					type: result?.resource_type,
					format: result?.format,
					name: name?.slice(0, name?.length - 1)?.join("."),
				});
			} catch (error) {
				removeTmp(file?.tempFilePath);
				if (reFile?.length > 0) {
					for (let i = 0; i < reFile.length; i++) {
						try {
							await cloudinary.v2.uploader.destroy(reFile?.[i]?.id);
						} catch (error) {
							console.log({ imgErr: error?.message });
						}
					}
				}
				console.log({ error });
				return ErrorResponse(res, 400, `Cloud: ${error?.message}`, "file");
			}
		}
		res.json({ data: reFile, msg: "File uploaded successfully" });
	} catch (error) {
		console.log(error);
		for (let i = 0; i < file.length; i++) {
			removeTmp(file?.[i]?.tempFilePath);
		}
		if (reFile?.length > 0) {
			for (let i = 0; i < reFile.length; i++) {
				try {
					await cloudinary.v2.uploader.destroy(reFile?.[i]?.id);
				} catch (error) {
					console.log({ imgErr: error.message });
				}
			}
		}
		return res.status(500).json({
			error: [
				{
					msg: error.message,
					param: "server",
				},
			],
		});
	}
};

let removeFunction = async (req, res) => {
	try {
		await cloudinaryFetcher();
		let { id } = req.body;

		if (!id) return ErrorResponse(res, 400, "Please include a file", "file");

		try {
			await cloudinary.v2.uploader.destroy(id);
		} catch (error) {
			console.log({ imgErr: error.message });
		}

		res.json({
			msg: "File deleted",
		});
	} catch (error) {
		console.log(error);
		return res.status(500).json({
			msg: error,
		});
	}
};

export let removeGeneral = async items => {
	try {
		await cloudinaryFetcher();
		if (items?.length > 0) {
			for (let i = 0; i < items?.length; i++) {
				try {
					await cloudinary.v2.uploader.destroy(items?.[i]?.id);
				} catch (error) {
					console.log({ imgErr: error.message });
				}
			}
		}
	} catch (error) {
		console.log({ imgErr: error.message });
	}
};

router.route("/").post(UserAuth, UserActive, UserNonApiAuth, uploadFunction);

router
	.route("/destroy")
	.post(UserAuth, UserActive, UserNonApiAuth, removeFunction);

const removeTmp = path => {
	fs.unlink(path, err => {
		if (err) throw err;
	});
};

export default router;
