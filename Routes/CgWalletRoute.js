import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
	isValidObjectId,
} from "../Middlewares/Auth.js";
import CgWalletModel from "../Models/CgWalletModel.js";
import { check, query, validationResult } from "express-validator";
import {
	APIfeatures,
	ErrorResponse,
	numberWithCommas,
	pagination,
} from "../Middlewares/ClassExports.cjs";
import CategoryModel from "../Models/CategoryModel.js";
import NetworkModel from "../Models/NetworkModel.js";
import WalletModel from "../Models/WalletModel.js";
import CgBalanceModel from "../Models/CgBalanceModel.js";
import { getSerialNo } from "../Controllers/DataController.js";
import WalletHistory from "../Models/WalletHistory.js";
import CgHistoryModel from "../Models/CgHistoryModel.js";
import UserModel from "../Models/UserModel.js";
import ActivityModel from "../Models/ActivityModel.js";
import { client } from "../Server.js";
import PermissionModel from "../Models/PermissionModel.js";
import moment from "moment";

const router = express.Router();
export let valueArr = ["disable", "enable"],
	sizes = ["MB", "GB", "TB"];

export const CgWalletPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "cgwalletdetails",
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

export const CgWalletCreditDebitPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "cgwalletdebitcredit",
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

export const CgWalletPurchasePermission = async (req, res, next) => {
	try {
		if (req?.user?.isAdmin) {
			if (req?.user?.privilege !== "superadmin") {
				let findOne = await PermissionModel.findOne({
					user: { $in: [req?.user?._id] },
					slug: "cgwalletpurchase",
				});
				if (!findOne)
					return ErrorResponse(res, 400, "Permission denied", "permission");
			}
		} else {
			if (["user", "topuser"]?.includes(req?.user?.privilege))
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
	.get(UserAuth, async (req, res) => {
		try {
			let find = {};
			if (!req?.user?.isAdmin || req?.userAuth !== "web admin")
				find = { enabler: "enable" };
			let cgWallet = await CgWalletModel.find(find);
			res.json({ msg: "Cg Wallet retrieved successfully", data: cgWallet });
		} catch (error) {
			console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
			});
		}
	})
	.post(
		UserAuth,
		UserAdminAuth,
		CgWalletPermission,
		[
			check("volume", "CgWallet volume is required").isFloat({ min: 0 }),
			check("amount", "CgWallet amount is required").isFloat({ min: 0 }),
			check("size", "CgWallet size is required").notEmpty(),
			check("category", "CgWallet category is required").isMongoId(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { enabler, volume, amount, size, category } = req?.body;

				let checkId = isValidObjectId(category);
				if (!checkId) {
					return ErrorResponse(res, 400, "Category not found", "category");
				}

				let checkCgCategory = await CategoryModel.findById(category).populate(
					"product",
					"name"
				);
				if (!checkCgCategory) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (!checkCgCategory?.product?.name?.includes("data")) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (size) {
					if (!sizes?.includes(size))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Size type not valid",
								param: "size",
								suggestions: sizes,
							},
						]);
				}

				let network = await NetworkModel.findOne({
					name: checkCgCategory?.categoryId?.includes("_")
						? checkCgCategory?.categoryId
								?.slice(0, checkCgCategory?.categoryId?.indexOf("_"))
								?.toUpperCase()
						: checkCgCategory?.categoryId?.toUpperCase(),
				});

				if (!network)
					return ErrorResponse(
						res,
						400,
						"CgWallet network not detectable",
						"network"
					);

				let findName = await CgWalletModel.findOne({
					amount,
					volume,
					category,
					size,
				});

				if (findName) {
					return ErrorResponse(
						res,
						400,
						"CgWallet with similar details exist",
						"category"
					);
				}

				if (enabler) {
					if (!valueArr?.includes(enabler))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Enabler type not valid",
								param: "enabler",
								suggestions: valueArr,
							},
						]);
				}

				let newCgWallet = new CgWalletModel({
					amount,
					size,
					volume,
					enabler: enabler || "enabler",
					category,
					network: network?._id,
				});

				await newCgWallet.save();

				let returnCgWallet = await CgWalletModel.findById(newCgWallet?._id);

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `created CgWallet ${
						returnCgWallet?.category?.name
					} ${numberWithCommas(returnCgWallet?.volume)} ${
						returnCgWallet?.size
					} of NGN ${numberWithCommas(returnCgWallet?.amount)}`,
					domain: req?.userDomain,
					reference: newCgWallet?._id,
					IdPath: "CgWallet",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${numberWithCommas(returnCgWallet?.volume)} ${
						returnCgWallet?.size
					} of NGN ${numberWithCommas(
						returnCgWallet?.amount
					)} created successfully`,
					data: returnCgWallet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.put(
		UserAuth,
		UserAdminAuth,
		CgWalletPermission,
		[query("cgwallet", "CgWallet id is required").isMongoId()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { enabler, volume, amount } = req?.body,
					{ cgwallet } = req?.query;

				let checkId = isValidObjectId(cgwallet);
				if (!checkId) {
					return ErrorResponse(res, 400, "CgWallet not found", "cgwallet");
				}

				let checkCgWallet = await CgWalletModel.findById(cgwallet);
				if (!checkCgWallet) {
					return ErrorResponse(res, 404, "CgWallet not found", "cgwallet");
				}

				if (enabler) {
					if (!valueArr?.includes(enabler))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Enabler type not valid",
								param: "enabler",
								suggestions: valueArr,
							},
						]);
				}

				if (amount) {
					if (Number(amount) <= 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"amount"
						);
				}

				if (volume) {
					if (Number(volume) <= 0)
						return ErrorResponse(
							res,
							400,
							"Invalid volume, kindly double check",
							"volume"
						);
				}

				await CgWalletModel.findByIdAndUpdate(cgwallet, {
					volume: volume || checkCgWallet?.volume,
					amount: amount || checkCgWallet?.amount,
					enabler: enabler || checkCgWallet?.enabler,
				});

				let returnCgWallet = await CgWalletModel.findById(cgwallet);

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `updated CgWallet ${
						returnCgWallet?.category?.name
					} ${numberWithCommas(returnCgWallet?.volume)} ${
						returnCgWallet?.size
					} of NGN ${numberWithCommas(returnCgWallet?.amount)}`,
					domain: req?.userDomain,
					reference: cgwallet,
					IdPath: "CgWallet",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${numberWithCommas(returnCgWallet?.volume)} ${
						returnCgWallet?.size
					} of NGN ${numberWithCommas(
						returnCgWallet?.amount
					)} updated successfully`,
					data: returnCgWallet,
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
		UserAdminAuth,
		CgWalletPermission,
		[query("cgwallet", "CgWallet id is required").isMongoId()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { cgwallet } = req?.query;

				let checkId = isValidObjectId(cgwallet);
				if (!checkId) {
					return ErrorResponse(res, 400, "CgWallet not found", "cgwallet");
				}

				let checkCgWallet = await CgWalletModel.findById(cgwallet);
				if (!checkCgWallet) {
					return ErrorResponse(res, 404, "CgWallet not found", "cgwallet");
				}

				await CgWalletModel.findByIdAndDelete(cgwallet);

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `deleted CgWallet ${
						checkCgWallet?.category?.name
					} ${numberWithCommas(checkCgWallet?.volume)} ${
						checkCgWallet?.size
					} of NGN ${numberWithCommas(checkCgWallet?.amount)}`,
					domain: req?.userDomain,
					reference: cgwallet,
					IdPath: "CgWallet",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${numberWithCommas(checkCgWallet?.volume)} ${
						checkCgWallet?.size
					} of NGN ${numberWithCommas(
						checkCgWallet?.amount
					)} deleted successfully`,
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
	.route("/buy")
	.post(
		UserAuth,
		UserNonApiAuth,
		UserActive,
		CgWalletPurchasePermission,
		[check("cgwallet", "CgWallet id is required").isMongoId()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { cgwallet } = req?.body;

				let checkId = isValidObjectId(cgwallet);
				if (!checkId) {
					return ErrorResponse(res, 400, "CgWallet not found(1)", "cgwallet");
				}

				let checkCgWallet = await CgWalletModel.findById(cgwallet);
				if (!checkCgWallet) {
					return ErrorResponse(res, 404, "CgWallet not found(2)", "cgwallet");
				}

				if (checkCgWallet?.enabler !== "enable") {
					return ErrorResponse(
						res,
						400,
						"CgWallet currently not available",
						"cgwallet"
					);
				}

				let wallet = await WalletModel.findOne({ user: req?.user?._id });

				if (!wallet)
					return ErrorResponse(res, 404, "User Wallet not found", "wallet");

				if (Number(wallet?.available) < Number(checkCgWallet?.amount))
					return ErrorResponse(
						res,
						404,
						`Insufficient wallet amount of NGN ${numberWithCommas(
							checkCgWallet?.amount
						)}, your current wallet balance is: NGN ${numberWithCommas(
							wallet?.available
						)}`,
						"amount"
					);
				let datum = {
					category: checkCgWallet?.category?._id,
					network: checkCgWallet?.network?._id,
					user: req?.user?._id,
				};

				await WalletModel.findByIdAndUpdate(wallet?._id, {
					available: wallet?.available - checkCgWallet?.amount,
				});

				let today = moment();
				let date = today.startOf("day").toISOString();
				try {
					var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
						user: req?.user?._id,
						title: "wallet",
						createdAt: {
							$gte: date,
						},
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				try {
					var cgwallet_item_id = await getSerialNo(
						res,
						CgHistoryModel,
						"CG|W",
						{
							user: req?.user?._id,
							title: "wallet",
							createdAt: {
								$gte: date,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				let findCgBalance = await CgBalanceModel.findOne(datum);

				var volume;

				if (checkCgWallet?.size === "GB") volume = checkCgWallet?.volume;
				else if (checkCgWallet?.size === "MB")
					volume = checkCgWallet?.volume / 1000;
				else if (checkCgWallet?.size === "TB")
					volume = checkCgWallet?.volume * 1000;

				if (findCgBalance) {
					await CgBalanceModel.findByIdAndUpdate(findCgBalance?._id, {
						volume: Number(Number(findCgBalance?.volume) + Number(volume)),
					});
				} else {
					findCgBalance = new CgBalanceModel({
						...datum,
						volume,
					});

					await findCgBalance?.save();
				}

				let returnValue = await CgBalanceModel.findById(findCgBalance?._id),
					message = `${checkCgWallet?.category?.name} ${numberWithCommas(
						checkCgWallet?.volume
					)} ${checkCgWallet?.size} of NGN ${numberWithCommas(
						checkCgWallet?.amount
					)}`;

				var newWallet1 = new CgHistoryModel({
					user: req?.user?._id,
					prevBalance: findCgBalance?.volume,
					deviceProperties: req?.deviceInfo,
					balance: Number(findCgBalance?.volume) + Number(volume),
					type: "credit",
					description: `${message} CG Wallet Data purchase`,
					amount: volume,
					domain: req?.userDomain,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
					item_id: cgwallet_item_id,
					price: checkCgWallet?.amount,
				});
				await newWallet1?.save();

				var newHistory = new WalletHistory({
					transaction: newWallet1?._id,
					user: req?.user?._id,
					prevBalance: wallet?.available,
					balance: wallet?.available - Number(checkCgWallet?.amount),
					amount: checkCgWallet?.amount,
					description: `${message} CG Wallet Data purchase`,
					item_id: wallet_item_id,
					domain: req?.userDomain,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
					usage: "cgwallet",
					transPath: "CgHistory",
				});

				await newHistory?.save();

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `${message} CG Wallet Data purchase`,
					domain: req?.userDomain,
					reference: newWallet1?._id,
					IdPath: "CgHistory",
					deviceProperties: req?.deviceInfo,
					isAdmin: false,
				});

				await newActivity?.save();

				res.json({
					msg: `${message} bought successfully`,
					data: returnValue,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.put(
		UserAuth,
		UserNonApiAuth,
		UserActive,
		UserAdminAuth,
		CgWalletCreditDebitPermission,
		[
			check("volume", "CgWallet volume is required").isFloat({ min: 0 }),
			check("size", "CgWallet size is required").notEmpty(),
			check("category", "CgWallet category is required").isMongoId(),
			check("user", "CgWallet user is required").isMongoId(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { volume, size, category, user } = req?.body;

				let checkId = isValidObjectId(category);
				if (!checkId) {
					return ErrorResponse(res, 400, "Category not found", "category");
				}

				let checkCgCategory = await CategoryModel.findById(category).populate(
					"product",
					"name"
				);
				if (!checkCgCategory) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (!checkCgCategory?.product?.name?.includes("data")) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (size) {
					if (!sizes?.includes(size))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Size type not valid",
								param: "size",
								suggestions: sizes,
							},
						]);
				}

				let network = await NetworkModel.findOne({
					name: checkCgCategory?.categoryId?.includes("_")
						? checkCgCategory?.categoryId
								?.slice(0, checkCgCategory?.categoryId?.indexOf("_"))
								?.toUpperCase()
						: checkCgCategory?.categoryId?.toUpperCase(),
				});

				if (!network)
					return ErrorResponse(
						res,
						400,
						"CgWallet network not detectable",
						"network"
					);

				let checkIdUser = isValidObjectId(user);
				if (!checkIdUser) {
					return ErrorResponse(res, 400, "User not found", "user");
				}

				let checkCgWalletUser = await UserModel.findOne({
					_id: user,
					privilege: { $in: ["reseller", "topuser", "agent"] },
				});
				if (!checkCgWalletUser) {
					return ErrorResponse(res, 404, "User not found", "user");
				}

				let datum = {
					category,
					network: network?._id,
					user,
				};
				let today = moment();
				let date = today.startOf("day").toISOString();
				try {
					var cgwallet_item_id = await getSerialNo(
						res,
						CgHistoryModel,
						"CG|W",
						{
							user,
							title: "wallet",
							createdAt: {
								$gte: date,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				let findCgBalance = await CgBalanceModel.findOne(datum);

				let newVolume;

				if (size === "GB") newVolume = volume;
				else if (size === "MB") newVolume = volume / 1000;
				else if (size === "TB") newVolume = volume * 1000;

				if (findCgBalance) {
					await CgBalanceModel.findByIdAndUpdate(findCgBalance?._id, {
						volume: Number(Number(findCgBalance?.volume) + Number(newVolume)),
					});
				} else {
					findCgBalance = new CgBalanceModel({
						...datum,
						volume: newVolume,
					});

					await findCgBalance?.save();
				}

				let returnValue = await CgBalanceModel.findById(findCgBalance?._id),
					message = `${checkCgCategory?.name} ${numberWithCommas(
						volume
					)} ${size}`;

				var newWallet1 = new CgHistoryModel({
					user,
					prevBalance: findCgBalance?.volume,
					deviceProperties: req?.deviceInfo,
					balance: Number(findCgBalance?.volume) + Number(newVolume),
					type: "credit",
					description: `${message} purchase`,
					amount: newVolume,
					domain: req?.userDomain,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
					item_id: cgwallet_item_id,
				});
				await newWallet1?.save();

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `${message} for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
					domain: req?.userDomain,
					reference: newWallet1?._id,
					IdPath: "CgHistory",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${message} bought successfully for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
					data: returnValue,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	)
	.patch(
		UserAuth,
		UserNonApiAuth,
		UserActive,
		UserAdminAuth,
		CgWalletCreditDebitPermission,
		[
			check("volume", "CgWallet volume is required").isFloat({ min: 0 }),
			check("size", "CgWallet size is required").notEmpty(),
			check("category", "CgWallet category is required").isMongoId(),
			check("user", "CgWallet user is required").isMongoId(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { volume, size, category, user } = req?.body;

				let checkId = isValidObjectId(category);
				if (!checkId) {
					return ErrorResponse(res, 400, "Category not found", "category");
				}

				let checkCgCategory = await CategoryModel.findById(category).populate(
					"product",
					"name"
				);
				if (!checkCgCategory) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (!checkCgCategory?.product?.name?.includes("data")) {
					return ErrorResponse(res, 404, "Category not found", "category");
				}

				if (size) {
					if (!sizes?.includes(size))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Size type not valid",
								param: "size",
								suggestions: sizes,
							},
						]);
				}

				let network = await NetworkModel.findOne({
					name: checkCgCategory?.categoryId?.includes("_")
						? checkCgCategory?.categoryId
								?.slice(0, checkCgCategory?.categoryId?.indexOf("_"))
								?.toUpperCase()
						: checkCgCategory?.categoryId?.toUpperCase(),
				});

				if (!network)
					return ErrorResponse(
						res,
						400,
						"CgWallet network not detectable",
						"network"
					);

				let checkIdUser = isValidObjectId(user);
				if (!checkIdUser) {
					return ErrorResponse(res, 400, "User not found", "user");
				}

				let checkCgWalletUser = await UserModel.findOne({
					_id: user,
					privilege: { $in: ["reseller", "topuser", "agent"] },
				});
				if (!checkCgWalletUser) {
					return ErrorResponse(res, 404, "User not found", "user");
				}

				let datum = {
					category,
					network: network?._id,
					user,
				};
				let today = moment();
				let date = today.startOf("day").toISOString();
				try {
					var cgwallet_item_id = await getSerialNo(
						res,
						CgHistoryModel,
						"CG|W",
						{
							user,
							title: "wallet",
							createdAt: {
								$gte: date,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				let findCgBalance = await CgBalanceModel.findOne(datum);

				let newVolume;

				if (size === "GB") newVolume = volume;
				else if (size === "MB") newVolume = volume / 1000;
				else if (size === "TB") newVolume = volume * 1000;

				if (findCgBalance) {
					await CgBalanceModel.findByIdAndUpdate(findCgBalance?._id, {
						volume: Number(Number(findCgBalance?.volume) - Number(newVolume)),
					});
				} else {
					findCgBalance = new CgBalanceModel({
						...datum,
						volume: -newVolume,
					});

					await findCgBalance?.save();
				}

				let returnValue = await CgBalanceModel.findById(findCgBalance?._id),
					message = `${checkCgCategory?.name} ${numberWithCommas(
						volume
					)} ${size}`;

				var newWallet1 = new CgHistoryModel({
					user,
					prevBalance: findCgBalance?.volume,
					deviceProperties: req?.deviceInfo,
					balance: Number(findCgBalance?.volume) - Number(newVolume),
					type: "debit",
					description: `${message} debit`,
					amount: newVolume,
					domain: req?.userDomain,
					channel: req?.userAuth,
					deviceProperties: req?.deviceInfo,
					item_id: cgwallet_item_id,
				});
				await newWallet1?.save();

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `${message} for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
					domain: req?.userDomain,
					reference: newWallet1?._id,
					IdPath: "CgHistory",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${message} debit successfully for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
					data: returnValue,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);
// .put(
// 	UserAuth,
// 	UserNonApiAuth,
// 	UserActive,
// 	UserAdminAuth,
// 	CgWalletCreditDebitPermission,
// 	[
// 		check("cgwallet", "CgWallet id is required").isMongoId(),
// 		check("user", "User id is required").isMongoId(),
// 	],
// 	async (req, res) => {
// 		try {
// 			let errors = validationResult(req);
// 			if (!errors.isEmpty()) {
// 				return res.status(400).json({
// 					error: errors.array(),
// 				});
// 			}
// 			let { cgwallet, user } = req?.body;

// 			let checkId = isValidObjectId(cgwallet);
// 			if (!checkId) {
// 				return ErrorResponse(res, 400, "CgWallet not found", "cgwallet");
// 			}

// 			let checkCgWallet = await CgWalletModel.findById(cgwallet);
// 			if (!checkCgWallet) {
// 				return ErrorResponse(res, 404, "CgWallet not found", "cgwallet");
// 			}

// 			let checkIdUser = isValidObjectId(user);
// 			if (!checkIdUser) {
// 				return ErrorResponse(res, 400, "User not found", "user");
// 			}

// 			let checkCgWalletUser = await UserModel.findOne({
// 				_id: user,
// 				privilege: { $in: ["reseller", "topuser", "agent"] },
// 			});
// 			if (!checkCgWalletUser) {
// 				return ErrorResponse(res, 404, "User not found", "user");
// 			}

// 			let datum = {
// 				category: checkCgWallet?.category?._id,
// 				network: checkCgWallet?.network?._id,
// 				user: checkCgWalletUser?._id,
// 			};
// 			let today = moment();
// 			let date = today.startOf("day").toISOString();
// 			try {
// 				var cgwallet_item_id = await getSerialNo(
// 					res,
// 					CgHistoryModel,
// 					"CG|W",
// 					{
// 						user: checkCgWalletUser?._id,
// 						title: "wallet",
// 						createdAt: {
// 							$gte: date,
// 						},
// 					}
// 				);
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}

// 			let findCgBalance = await CgBalanceModel.findOne(datum);

// 			let volume;

// 			if (checkCgWallet?.size === "GB") volume = checkCgWallet?.volume;
// 			else if (checkCgWallet?.size === "MB")
// 				volume = checkCgWallet?.volume / 1000;
// 			else if (checkCgWallet?.size === "TB")
// 				volume = checkCgWallet?.volume * 1000;

// 			if (findCgBalance) {
// 				await CgBalanceModel.findByIdAndUpdate(findCgBalance?._id, {
// 					volume: Number(Number(findCgBalance?.volume) + Number(volume)),
// 				});
// 			} else {
// 				findCgBalance = new CgBalanceModel({
// 					...datum,
// 					volume,
// 				});

// 				await findCgBalance?.save();
// 			}

// 			let returnValue = await CgBalanceModel.findById(findCgBalance?._id),
// 				message = `${checkCgWallet?.category?.name} ${numberWithCommas(
// 					checkCgWallet?.volume
// 				)} ${checkCgWallet?.size} of NGN ${numberWithCommas(
// 					checkCgWallet?.amount
// 				)}`;

// 			var newWallet1 = new CgHistoryModel({
// 				user: checkCgWalletUser?._id,
// 				prevBalance: findCgBalance?.volume,
// 				deviceProperties: req?.deviceInfo,
// 				balance: Number(findCgBalance?.volume) + Number(volume),
// 				type: "credit",
// 				description: `${message} purchase`,
// 				amount: volume,
// 				domain: req?.userDomain,
// 				channel: req?.userAuth,
// 				deviceProperties: req?.deviceInfo,
// 				item_id: cgwallet_item_id,
// 			});
// 			await newWallet1?.save();

// 			let newActivity = new ActivityModel({
// 				user: req?.user?._id,
// 				message: `${message} for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
// 				domain: req?.userDomain,
// 				reference: newWallet1?._id,
// 				IdPath: "CgHistory",
// 				deviceProperties: req?.deviceInfo,
// 			});

// 			await newActivity?.save();

// 			res.json({
// 				msg: `${message} bought successfully for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
// 				data: returnValue,
// 			});
// 		} catch (error) {
// 			console.log(error.message);
// 			return res.status(500).json({
// 				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 			});
// 		}
// 	}
// )
// .patch(
// 	UserAuth,
// 	UserNonApiAuth,
// 	UserActive,
// 	UserAdminAuth,
// 	CgWalletCreditDebitPermission,
// 	[
// 		check("cgwallet", "CgWallet id is required").isMongoId(),
// 		check("user", "User id is required").isMongoId(),
// 	],
// 	async (req, res) => {
// 		try {
// 			let errors = validationResult(req);
// 			if (!errors.isEmpty()) {
// 				return res.status(400).json({
// 					error: errors.array(),
// 				});
// 			}
// 			let { cgwallet, user } = req?.body;

// 			let checkId = isValidObjectId(cgwallet);
// 			if (!checkId) {
// 				return ErrorResponse(res, 400, "CgWallet not found", "cgwallet");
// 			}

// 			let checkCgWallet = await CgWalletModel.findById(cgwallet);
// 			if (!checkCgWallet) {
// 				return ErrorResponse(res, 404, "CgWallet not found", "cgwallet");
// 			}

// 			let checkIdUser = isValidObjectId(user);
// 			if (!checkIdUser) {
// 				return ErrorResponse(res, 400, "User not found", "user");
// 			}

// 			let checkCgWalletUser = await UserModel.findOne({
// 				_id: user,
// 				privilege: { $in: ["reseller", "topuser", "agent"] },
// 			});
// 			if (!checkCgWalletUser) {
// 				return ErrorResponse(res, 404, "User not found", "user");
// 			}

// 			let datum = {
// 				category: checkCgWallet?.category?._id,
// 				network: checkCgWallet?.network?._id,
// 				user: checkCgWalletUser?._id,
// 			};

// 			try {
// 				let today = moment();
// 				let date = today.startOf("day").toISOString();
// 				var cgwallet_item_id = await getSerialNo(
// 					res,
// 					CgHistoryModel,
// 					"CG|W",
// 					{
// 						user: checkCgWalletUser?._id,
// 						title: "wallet",
// 						createdAt: {
// 							$gte: date,
// 						},
// 					}
// 				);
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}

// 			let findCgBalance = await CgBalanceModel.findOne(datum);

// 			let volume;

// 			if (checkCgWallet?.size === "GB") volume = checkCgWallet?.volume;
// 			else if (checkCgWallet?.size === "MB")
// 				volume = checkCgWallet?.volume / 1000;
// 			else if (checkCgWallet?.size === "TB")
// 				volume = checkCgWallet?.volume * 1000;

// 			if (findCgBalance) {
// 				await CgBalanceModel.findByIdAndUpdate(findCgBalance?._id, {
// 					volume: Number(Number(findCgBalance?.volume) - Number(volume)),
// 				});
// 			} else {
// 				findCgBalance = new CgBalanceModel({
// 					...datum,
// 					volume: -volume,
// 				});

// 				await findCgBalance?.save();
// 			}

// 			let returnValue = await CgBalanceModel.findById(findCgBalance?._id),
// 				message = `${checkCgWallet?.category?.name} ${numberWithCommas(
// 					checkCgWallet?.volume
// 				)} ${checkCgWallet?.size} of NGN ${numberWithCommas(
// 					checkCgWallet?.amount
// 				)}`;

// 			var newWallet1 = new CgHistoryModel({
// 				user: checkCgWalletUser?._id,
// 				prevBalance: findCgBalance?.volume,
// 				deviceProperties: req?.deviceInfo,
// 				balance: Number(findCgBalance?.volume) - Number(volume),
// 				type: "debit",
// 				description: `${message} debit`,
// 				amount: volume,
// 				domain: req?.userDomain,
// 				channel: req?.userAuth,
// 				deviceProperties: req?.deviceInfo,
// 				item_id: cgwallet_item_id,
// 			});
// 			await newWallet1?.save();

// 			let newActivity = new ActivityModel({
// 				user: req?.user?._id,
// 				message: `${message} for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
// 				domain: req?.userDomain,
// 				reference: newWallet1?._id,
// 				IdPath: "CgHistory",
// 				deviceProperties: req?.deviceInfo,
// 			});

// 			await newActivity?.save();

// 			res.json({
// 				msg: `${message} debit successfully for ${checkCgWalletUser?.lastName} ${checkCgWalletUser?.firstName}`,
// 				data: returnValue,
// 			});
// 		} catch (error) {
// 			console.log(error.message);
// 			return res.status(500).json({
// 				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 			});
// 		}
// 	}
// );

router.route("/history").get(UserAuth, UserNonApiAuth, async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { type, user, search, myCase } = req?.query;

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 500,
		};

		let find = { domain: req?.userDomain };

		let typeArr = ["all", "credit", "debit"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "Cg Wallet type not found");

		if (!req?.user?.isAdmin) {
			find = { ...find, user: req?.user?._id };
		} else if (req?.user?.isAdmin && myCase === "admin") {
			find = { ...find, user: req?.user?._id };
		} else {
			find = {
				...find,
			};
		}

		if (type && type !== "all") {
			if (!user) {
				find = { ...find, type };
			} else {
				let checkId = isValidObjectId(user);

				if (!checkId) return ErrorResponse(res, 404, "User not found", "user");
				let checkUser = await UserModel.findById(user);
				if (!checkUser)
					return ErrorResponse(res, 404, "User not found", "user", [
						{
							msg: "Type not valid",
							param: "type",
							suggestions: typeArr,
						},
					]);
				find = { ...find, user };
			}
		}

		if (search) {
			let find2 = [
				{
					item_id: { $regex: search, $options: "i" },
				},
				{
					description: { $regex: search, $options: "i" },
				},
			];
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						prevBalance: search,
					},
					{
						balance: search,
					},
					{
						amount: search,
					},
				];
			}
			find = {
				...find,
				$or: [...find2],
			};
		}

		let features = new APIfeatures(
			CgHistoryModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query.populate("user transaction");

		let totalData = await CgHistoryModel.find(find);

		let paginate = pagination(
			totalData?.length,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		let main = {
			msg: `${type} cg wallet successfully retrieved`,
			data,
			paginate,
			search,
		};

		let success = client.set(
			`${req?.method}${req?.originalUrl}${req?.user?._id}`,
			main,
			60 * 60 * 5
		);

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
});

export default router;
