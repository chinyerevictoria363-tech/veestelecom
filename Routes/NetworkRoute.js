import express from "express";
import { param, check } from "express-validator";
import { dataValidationControl } from "../Controllers/UserController.js";
import {
	isValidObjectId,
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import ContentModel from "../Models/ContentModel.js";
import NetworkModel from "../Models/NetworkModel.js";
import PermissionModel from "../Models/PermissionModel.js";
import { getCachedProductGeneral } from "../Controllers/TransactionController.js";
import { client } from "../Server.js";

let router = express.Router();

export const DeleteCache = str => {
	let getKeys = client?.keys(),
		newK;

	if (getKeys?.length > 0 && str) {
		for (let k = 0; k < getKeys.length; k++) {
			const element = getKeys[k];
			if (element?.includes(str)) {
				if (Array.isArray(newK)) newK?.push(element);
				else newK = [element];
			}
		}
		if (newK?.length > 0) {
			let success = client.del(newK);
		}
	}
};

export const NetworkPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "networkdetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/")
	.get(UserAuth, getCachedProductGeneral, async (req, res) => {
		try {
			let networks = await NetworkModel.find();

			let main = { msg: "Networks retrieved successfully", data: networks };

			let success = client.set(
				`${req?.method}${req?.originalUrl}`,
				main,
				60 * 60
			);

			res.json(main);
		} catch (error) {
			console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
			});
		}
	})
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		NetworkPermission,
		[
			check("name", "Name required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let { name, image } = req.body;

				var finalData = [],
					savedData = [],
					errArr = [];

				await dataValidationControl(
					res,
					[image],
					finalData,
					savedData,
					errArr,
					"image"
				);

				let findNetworkExist = await NetworkModel.findOne({
					name: name?.toUpperCase(),
				});

				if (findNetworkExist)
					errArr?.push({
						msg: "Network name exist",
						param: "name",
					});

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				var newSet = new NetworkModel({
					name: name?.toUpperCase(),
					image: savedData?.[0],
				});
				await newSet.save();

				for (let f = 0; f < savedData.length; f++) {
					try {
						await ContentModel.findByIdAndUpdate(
							savedData[f],
							{
								reference: newSet?._id,
								user: req?.user?._id,
							},
							{ new: true }
						);
					} catch (error) {
						console.log({ error: error.message });
						return ErrorResponse(res, 400, error.message);
					}
				}

				DeleteCache("GET/api/v1/network");

				res.json({
					msg: `Network ${name?.toUpperCase()} added`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

router
	?.route("/:network")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		NetworkPermission,
		[
			param("network", "Network id is required").isMongoId(),
			check("name", "Name required").notEmpty(),
			check("image", "Image required").isObject(),
			check("image.url", "Image URL is required").isURL(),
			check("image.id", "Image id is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let { name, image } = req.body,
					{ network } = req?.params;

				var finalData = [],
					savedData = [],
					errArr = [];

				let checkId = isValidObjectId(network);

				if (!checkId)
					errArr?.push({
						msg: "Invalid network id",
						param: "network",
					});
				if (checkId) {
					var findNetwork = await NetworkModel.findById(network);

					if (!findNetwork)
						errArr.push({ msg: "Network not found", param: "network" });
				}

				if (!image?._id) {
					await dataValidationControl(
						res,
						[image],
						finalData,
						savedData,
						errArr,
						"image"
					);
				}

				let findNetworkExist = await NetworkModel.findOne({
					name: name?.toUpperCase(),
				});

				if (findNetworkExist && findNetworkExist?._id?.toString() !== network)
					errArr?.push({
						msg: "Network name exist",
						param: "name",
					});

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await NetworkModel.findByIdAndUpdate(
					network,
					{
						name: name ? name?.toUpperCase() : findNetwork?.name,
						image: !image?._id ? savedData?.[0] : image?._id,
					},
					{ new: true }
				);

				if (!image?._id) {
					for (let f = 0; f < savedData.length; f++) {
						try {
							await ContentModel.findByIdAndUpdate(
								savedData[f],
								{
									reference: findNetwork?._id,
									user: req?.user?._id,
								},
								{ new: true }
							);
							await ContentModel.findByIdAndDelete(findNetwork?.image, {
								new: true,
							});
						} catch (error) {
							console.log({ error: error.message });
							return ErrorResponse(res, 400, error.message);
						}
					}
				}

				let newSet = await NetworkModel.findById(network);

				DeleteCache("GET/api/v1/network");

				res.json({
					msg: `Network ${
						name ? name : findNetwork?.name
					} updated successfully`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		NetworkPermission,
		[param("network", "Network id is required").isMongoId()],
		async (req, res) => {
			try {
				let { network } = req?.params;

				var errArr = [];

				let checkId = isValidObjectId(network);

				if (!checkId)
					errArr?.push({
						msg: "Invalid network id",
						param: "network",
					});
				if (checkId) {
					var findNetwork = await NetworkModel.findById(network);

					if (!findNetwork)
						errArr.push({ msg: "Network not found", param: "network" });
				}

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await ContentModel.deleteMany({ reference: network }, { new: true });

				await NetworkModel.findByIdAndDelete(network, { new: true });

				DeleteCache("GET/api/v1/network");

				res.json({
					msg: `Network ${findNetwork?.name} deleted successfully`,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

export default router;
