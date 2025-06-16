import axios from "axios";
import { validationResult } from "express-validator";
import moment from "moment";
import mongoose from "mongoose";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	APIfeatures,
	ErrorResponse,
	getUniquePasscode,
	numberWithCommas,
	pagination,
} from "../Middlewares/ClassExports.cjs";
import CardModel from "../Models/CardModel.js";
import NotificationModel from "../Models/NotificationModel.js";
import PendingHistoryModel from "../Models/PendingHistoryModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import UserModel from "../Models/UserModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import crypto from "crypto";
import sha512 from "js-sha512";
import UseCaseModel from "../Models/UseCaseModel.js";
import Flutterwave from "flutterwave-node-v3";
import ActivityModel from "../Models/ActivityModel.js";
import BonusModel from "../Models/BonusModel.js";
import BillerModel from "../Models/BillerModel.js";
import bcrypt from "bcryptjs";
import { referralSystem } from "./ElectricityController.js";
import { client } from "../Server.js";
import CgBalanceModel from "../Models/CgBalanceModel.js";
import PendingTransactionModel from "../Models/PendingTransactionModel.js";
import { Paginator } from "../Middlewares/Paginator.js";
import { AccountLinkingDebit } from "./UserController.js";
import EnvAlt from "../Models/EnvAlt.js";
import { nonceStr, removeUndefined } from "../Utils/misc.js";
import { generateSignature } from "../Utils/generate-signature.js";
import { verifySignature } from "../Utils/verify-signature.js";

export const delay = (t, val) =>
	new Promise(resolve => setTimeout(resolve, t, val));

export const getWalletHistory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { type, user, search, general, startDate, endDate, authorizer } =
			req?.query;

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};

		let find = { domain: req?.userDomain };

		let typeArr = ["all", "commission", "bonus", "wallet", "referral"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "Wallet type not found");

		if (type && type === "all") {
			if (!req?.user?.isAdmin || req?.userAuth !== "webadmin") {
				find = { ...find, user: req?.user?._id };
			}
		} else if (type && ["commission", "referral"]?.includes(type) && general) {
			if (req?.user?.isAdmin && req?.userAuth === "webadmin") {
				find = { ...find };
			}
		} else {
			find = {
				...find,
				user: req?.user?._id,
			};
		}

		if (authorizer)
			if (req?.user?.isAdmin && req?.userAuth === "webadmin") {
				find = {
					...find,
					$or: [
						{
							authorizer,
						},
						{
							user: authorizer,
						},
					],
				};
				delete find.user;
			}

		if (type && type !== "all") {
			if (!user) {
				find = { ...find, title: type };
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
		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let find2 = [
				{
					item_id: search,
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
						usage: search,
					},
					{
						amount: search,
					},
				];
			}
			if (type && ["commission", "referral"]?.includes(type) && general) {
				let searchUsers = await UserModel.find({
						$or: [
							{
								firstName: search,
							},
							{
								lastName: search,
							},
							{ email: search },
							{ telephone: search },
						],
					}),
					users = [];

				for (let i = 0; i < searchUsers.length; i++) {
					users?.push(searchUsers?.[i]?._id);
				}

				if (searchUsers?.length > 0)
					find2 = [...find2, { user: { $in: users } }];
			}
			find = {
				...find,
				$or: [...find2],
			};
		}

		// let features = new APIfeatures(
		// 	WalletHistory.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		let paginator = await Paginator(WalletHistory, find, {
			...req?.query,
			populate: [
				{
					path: "authorizer",
					select: "lastName firstName email privilege telephone",
					strictPopulate: false,
				},
				{
					path: "user",
					select: "lastName firstName email privilege telephone wallet",
					strictPopulate: false,
					populate: { path: "wallet", select: "wallet_id" },
				},
				{ path: "transaction", select: "type properties" },
			],
			sort: "-createdAt",
		});

		// let data = await features.query.populate("transaction").populate({
		// 	param: "user",
		// 	select: "firstName lastName email telephone wallet privilege",
		// 	populate: {
		// 		param: "wallet",
		// 		select: "wallet_id",
		// 	},
		// });

		// let totalData = await WalletHistory.find(find),
		// 	total = totalData
		// 		?.filter(it => it?.amount)
		// 		?.reduce((ac, i) => (ac += i?.amount), 0);

		// let paginate = pagination(
		// 	totalData?.length,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data?.length
		// );

		let main = {
			msg: `${type} wallet successfully retrieved`,
			...paginator,
			search,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletFunding = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { type, search, startDate, endDate } = req?.query;

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};

		let find = { domain: req?.userDomain };

		let typeArr = [
			"budpay",
			"monnify",
			"flutterwave",
			"manual",
			"paystack",
			"payvessel",
			"palmpay",
			"billstack",
			"transfer",
		];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "Wallet fund type not valid", "type", [
				{
					msg: "Wallet funding type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (type) {
			find = { ...find, provider: type };
		}

		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let searchUsers = await UserModel.find({
					$or: [
						{
							firstName: search,
						},
						{
							lastName: search,
						},
						{ email: search },
						{ telephone: search },
					],
				}),
				users = [];

			for (let i = 0; i < searchUsers.length; i++) {
				users?.push(searchUsers?.[i]?._id);
			}

			let find2 = [{ reference: search }];
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						amount: search,
					},
				];
			}
			if (searchUsers?.length > 0) find2 = [...find2, { user: { $in: users } }];
			find = {
				...find,
				$or: [...find2],
			};
		}

		let features = new APIfeatures(
			PendingHistoryModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query
			.populate(
				"user authorizer",
				"avatar lastName firstName email telephone privilege"
			)
			.populate("wallet wallet2")
			.populate({
				path: "wallet2",
				populate: {
					path: "user",
					select: "avatar lastName firstName email telephone privilege",
				},
			});

		let totalData = await PendingHistoryModel.find(find),
			total = totalData
				?.filter(it => it?.amount)
				?.reduce((ac, i) => (ac += i?.amount), 0),
			gain = totalData
				?.filter(it => it?.gain)
				?.reduce((ac, i) => (ac += i?.gain), 0);

		let paginate = pagination(
			totalData?.length,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		res.json({
			msg: `${type} wallet funding successfully retrieved`,
			data,
			paginate,
			search,
			total,
			gain,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getManualApproval = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { type, search } = req?.query;

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 500,
		};

		let find = { domain: req?.userDomain, action: { $nin: ["approved"] } };

		let typeArr = ["virtual", "card", "transfer"];

		if (!typeArr?.includes(type))
			return ErrorResponse(
				res,
				404,
				"Wallet fund type type not valid",
				"type",
				[
					{
						msg: "Wallet funding type not valid",
						param: "type",
						suggestions: typeArr,
					},
				]
			);

		if (type) {
			find = { ...find, type };
		}

		if (search) {
			let searchUsers = await UserModel.find({
					$or: [
						{
							firstName: { $regex: search, $options: "i" },
						},
						{
							lastName: { $regex: search, $options: "i" },
						},
						{ email: { $regex: search, $options: "i" } },
						{ telephone: { $regex: search, $options: "i" } },
					],
				}),
				users = [];

			for (let i = 0; i < searchUsers.length; i++) {
				users?.push(searchUsers?.[i]?._id);
			}

			let find2 = [];
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						amount: search,
					},
				];
			}
			if (searchUsers?.length > 0) find2 = [...find2, { user: { $in: users } }];
			find = {
				...find,
				$or: [...find2],
			};
		}

		let features = new APIfeatures(
			PendingHistoryModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query
			.populate("user", "avatar lastName firstName email telephone")
			.populate("wallet wallet2")
			.populate({
				path: "wallet2",
				populate: {
					path: "user",
					select: "avatar lastName firstName email telephone",
				},
			});

		let totalData = await PendingHistoryModel.find(find)?.countDocuments();

		let paginate = pagination(
			totalData,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		let main = {
			msg: `${type} wallet funding successfully retrieved`,
			data,
			paginate,
			search,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateManualApproval = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params,
			{ decline } = req?.query;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid update id", "id");

		let findPender = await PendingHistoryModel.findById(id);
		if (!findPender)
			return ErrorResponse(res, 404, "Pending history not found", "id");

		if (!findPender?.statusText?.toLowerCase()?.includes("success"))
			return ErrorResponse(
				res,
				400,
				"Pending history transaction initially not successful",
				"id"
			);

		if (findPender?.action === "approved")
			return ErrorResponse(
				res,
				400,
				"Wallet pending history already approved",
				"action"
			);
		if (findPender?.action === "declined")
			return ErrorResponse(
				res,
				400,
				"Wallet pending history already declined",
				"action"
			);

		if (decline)
			if (findPender?.type !== "transfer") {
				return ErrorResponse(
					res,
					400,
					"Decline is only available for Wallet to wallet pending history",
					"decline"
				);
			}

		let findWallet;
		if (findPender?.type === "virtual") {
			findWallet = await WalletHistory?.findOne({
				"data.transactionReference": findPender?.data?.transactionReference,
			});
		}
		if (findPender?.type === "card") {
			findWallet = await WalletHistory?.findOne(
				findPender?.provider === "flutterwave"
					? {
							"data.flw_ref": findPender?.data?.flw_ref,
					  }
					: {
							"data.reference": findPender?.data?.reference,
					  }
			);
		}
		if (findPender?.type === "transfer") {
			findWallet = await WalletHistory?.find({
				_id: { $in: findPender?.data },
			});
		}

		if (findPender?.type !== "transfer") {
			if (!findWallet)
				return ErrorResponse(res, 404, "Pending history not found", "id");

			if (findWallet?.statusText?.toLowerCase()?.includes("funded"))
				return ErrorResponse(
					res,
					404,
					"Pending history already approved",
					"id"
				);

			let walletId = await WalletModel.findOne({ user: findWallet?.user });

			await WalletHistory?.findByIdAndUpdate(
				findWallet?._id,
				{
					status: true,
					statusText: "funded",
				},
				{ new: true }
			);

			await WalletModel.findOneAndUpdate(
				{ user: findPender?.user },
				{
					// available: Number(walletId?.available) + Number(findPender?.amount),
					$inc: { available: Number(findPender?.amount) },
				},
				{ new: true }
			);
		}

		if (findPender?.type === "transfer") {
			if (findWallet?.length === 0)
				return ErrorResponse(res, 404, "Pending history not found", "id");

			if (findWallet?.[0]?.statusText?.toLowerCase()?.includes("funded"))
				return ErrorResponse(
					res,
					400,
					"Pending history already approved",
					"id"
				);
			if (findWallet?.[0]?.statusText?.toLowerCase()?.includes("reject"))
				return ErrorResponse(
					res,
					400,
					"Pending history already rejected",
					"id"
				);

			let findWallety = await WalletModel.findOne({
				user: findPender?.user,
			}).populate("user", "lastName firstName");

			if (Number(findWallety?.available) <= Number(findPender?.amount))
				return ErrorResponse(
					res,
					400,
					`${findWallety?.user?.lastName} ${
						findWallety?.user?.firstName
					} has insuffient wallet balance to proceed with the approval, wallet balance: NGN ${numberWithCommas(
						Number(findWallety?.available).toFixed(2)
					)} at the moment`,
					"available"
				);

			for (let i = 0; i < findWallet.length; i++) {
				let walletId = await WalletModel.findOne({
					user: findWallet?.[i]?.user,
				});
				if (!decline) {
					if (
						findPender?.user?.toString() === findWallet?.[i]?.user?.toString()
					) {
						console.log({ walletId }, "user");
						await WalletModel.findOneAndUpdate(
							{ user: findWallet?.[i]?.user },
							{
								// available:
								// 	Number(walletId?.available) - Number(findPender?.amount),
								$inc: { available: -Number(findPender?.amount) },
							},
							{ new: true }
						);
					} else {
						console.log({ walletId }, "end-user");
						await WalletModel.findOneAndUpdate(
							{ user: findWallet?.[i]?.user },
							{
								// available:
								// Number(walletId?.available) + Number(findPender?.amount),
								$inc: { available: Number(findPender?.amount) },
							},
							{ new: true }
						);
					}
				}
				await WalletHistory?.findByIdAndUpdate(
					findWallet?.[i]?._id,
					{
						status: true,
						statusText: decline ? "rejected" : "funded",
					},
					{ new: true }
				);
			}
		}

		await PendingHistoryModel.findByIdAndUpdate(
			findPender?._id,
			{ action: decline ? "declined" : "approved" },
			{ new: true }
		);

		let updateValue = await PendingHistoryModel.findById(id)
			.populate("user", "avatar lastName firstName email telephone")
			.populate("wallet wallet2")
			.populate({
				path: "wallet2",
				populate: {
					path: "user",
					select: "avatar lastName firstName email telephone",
				},
			});

		res.json({
			msg: `Pending ${findPender?.type} ${findPender?.provider} history updated successfully`,
			data: updateValue,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const moveBonus = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		// if (usecase?.[0]?.fundWallet !== "enable")
		// 	return ErrorResponse(
		// 		res,
		// 		400,
		// 		"This service is currently not available, please try again later",
		// 		"fundWallet"
		// 	);
		var findWallet = await WalletModel.findOne({ user: req?.user?._id }),
			{ amount } = req?.body,
			mainAmount = Number(amount) || Number(findWallet?.bonus);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		if (Number(mainAmount) <= 0)
			return ErrorResponse(
				res,
				400,
				"You do not have sufficient bonus available"
			);

		if (amount)
			if (Number(amount) > Number(findWallet?.bonus))
				return ErrorResponse(
					res,
					400,
					"You do not have sufficient bonus available"
				);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|B", {
				user: req?.user?._id,
				title: "bonus",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet = new WalletHistory({
			user: req?.user?._id,
			prevBalance: findWallet?.bonus,
			balance: findWallet?.bonus - mainAmount,
			deviceProperties: req?.deviceInfo,
			type: "debit",
			title: "bonus",
			usage: "bonus",
			description: "Moved Bonus to Main Wallet",
			deviceProperties: req?.deviceInfo,
			amount: mainAmount,
			item_id: wallet_item_id,
			channel: req?.userAuth,
		});
		await newWallet?.save();

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id2 = await getSerialNo(res, WalletHistory, "WH|W", {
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

		var newWallet2 = new WalletHistory({
			user: req?.user?._id,
			deviceProperties: req?.deviceInfo,
			prevBalance: findWallet?.available,
			balance: findWallet?.available + Number(mainAmount),
			type: "credit",
			title: "wallet",
			usage: "fund",
			description: "Moved Bonus to Main Wallet",
			amount: mainAmount,
			deviceProperties: req?.deviceInfo,
			item_id: wallet_item_id2,
			channel: req?.userAuth,
		});
		await newWallet2?.save();

		await WalletModel.findOneAndUpdate(
			{ user: req?.user?._id },
			{
				// available: findWallet?.available + Number(mainAmount),
				// bonus: findWallet?.bonus - Number(mainAmount)
				$inc: {
					available: Number(mainAmount),
					bonus: -Number(mainAmount),
				},
			}
		);

		res.json({ msg: "Bonus moved successfully" });
	} catch (error) {
		if (newWallet) await WalletHistory.findByIdAndDelete(newWallet?._id);
		if (newWallet2) {
			await WalletHistory.findByIdAndDelete(newWallet2?._id);
			await WalletModel.findOneAndUpdate(
				{ user: req?.user?._id },
				{
					// available: findWallet?.available - Number(mainAmount),
					bonus: findWallet?.bonus,
					$inc: {
						available: -Number(mainAmount),
						// bonus: Number(mainAmount)
					},
				}
			);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const moveCommission = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		// if (usecase?.[0]?.fundWallet !== "enable")
		// 	return ErrorResponse(
		// 		res,
		// 		400,
		// 		"This service is currently not available, please try again later",
		// 		"fundWallet"
		// 	);
		var findWallet = await WalletModel.findOne({ user: req?.user?._id }),
			{ amount } = req?.body,
			mainAmount = Number(amount) || Number(findWallet?.commission);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		if (Number(mainAmount) <= 0)
			return ErrorResponse(
				res,
				400,
				"You do not have sufficient commission available"
			);

		if (amount)
			if (Number(amount) > Number(findWallet?.commission))
				return ErrorResponse(
					res,
					400,
					"You do not have sufficient commission available"
				);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|C", {
				user: req?.user?._id,
				title: "commission",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet = new WalletHistory({
			user: req?.user?._id,
			prevBalance: findWallet?.commission,
			balance: findWallet?.commission - mainAmount,
			type: "debit",
			title: "commission",
			usage: "commission",
			deviceProperties: req?.deviceInfo,
			description: "Moved Commission to Main Wallet",
			amount: mainAmount,
			deviceProperties: req?.deviceInfo,
			item_id: wallet_item_id,
			channel: req?.userAuth,
		});
		await newWallet?.save();

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id2 = await getSerialNo(res, WalletHistory, "WH|W", {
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

		var newWallet2 = new WalletHistory({
			user: req?.user?._id,
			prevBalance: findWallet?.available,
			deviceProperties: req?.deviceInfo,
			balance: findWallet?.available + Number(mainAmount),
			type: "credit",
			title: "wallet",
			usage: "fund",
			description: "Moved Commission to Main Wallet",
			deviceProperties: req?.deviceInfo,
			amount: mainAmount,
			item_id: wallet_item_id2,
			channel: req?.userAuth,
		});
		await newWallet2?.save();

		await WalletModel.findOneAndUpdate(
			{ user: req?.user?._id },
			{
				// available: findWallet?.available + Number(mainAmount),
				// commission: findWallet?.commission - Number(mainAmount),
				$inc: {
					available: Number(mainAmount),
					commission: -Number(mainAmount),
				},
			}
		);

		res.json({ msg: "Commission moved successfully" });
	} catch (error) {
		if (newWallet) await WalletHistory.findByIdAndDelete(newWallet?._id);
		if (newWallet2) {
			await WalletHistory.findByIdAndDelete(newWallet2?._id);
			await WalletModel.findOneAndUpdate(
				{ user: req?.user?._id },
				{
					$inc: {
						available: -Number(mainAmount),
						// commission: Number(mainAmount)
					},
					// available: findWallet?.available - Number(mainAmount),
					commission: findWallet?.commission,
				}
			);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const addWallet = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, type, pin, remark } = req?.body,
			usecase = await UseCaseModel.find();

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (req?.deviceInfo) {
			let devInfo = req?.deviceInfo;
			if (
				devInfo?.os?.name?.toLowerCase()?.includes("gnu/linux") &&
				devInfo?.client?.name?.toLowerCase()?.includes("firefox") &&
				devInfo?.device?.type?.toLowerCase()?.includes("desktop")
			) {
				return ErrorResponse(
					res,
					400,
					"Request could not be completed at the moment, please try again later",
					"reference"
				);
			}
		}

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			);

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user);
		}

		if (process.env.MY_ENV === "production")
			if (findUser?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (req?.userAuth !== "api") {
			let findWalletIn = await WalletModel.findOne({
				user: req?.user?._id,
			});
			if (findWalletIn?.wallet_pin) {
				if (!pin)
					return ErrorResponse(
						res,
						400,
						"Wallet transaction pin required",
						"wallet_pin"
					);
				let isMatch = await bcrypt.compare(pin, findWalletIn?.wallet_pin);
				if (!isMatch)
					return ErrorResponse(res, 400, "Invalid wallet pin", "wallet_pin");
			}
		}

		var findWallet = await WalletModel.findOne(
			type === "wallet" ? { wallet_id: user } : { user: findUser?._id }
		);

		let timer = usecase?.[0]?.duplicateTransactionTimer || 3;
		let todayInit = moment(moment().subtract(timer, "minutes"));
		let dateInit = todayInit.toISOString();

		let findTransInit = await WalletHistory.find({
			"createdAt": {
				$gte: dateInit,
			},
			"data.type": type,
			"data.user": user,
			"data.amount": amount,
			"type": "credit",
			"case": "manual",
		});

		if (findTransInit?.length > 0) {
			let newTimer = timer * 60,
				initOne = newTimer % 60,
				initTwo = Math.floor(newTimer / 60);
			let newTimer2 = (1 + timer) * 60,
				init2One = newTimer2 % 60,
				init2Two = Math.floor(newTimer2 / 60);

			return ErrorResponse(
				res,
				400,
				`Possible duplicate funding, please try again in ${
					initTwo ? `${initTwo}m` : ``
				}${initOne ? `${initTwo ? ":" : ""}${initOne}s` : ``}-${
					init2Two ? `${init2Two}m` : ``
				}${init2One ? `${init2Two ? ":" : ""}${init2One}s` : ``} time`,
				"timer"
			);
		}

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
				user: findUser?._id,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet = new WalletHistory({
			user: findWallet?.user,
			prevBalance:
				req?.userDomain === "test"
					? findWallet?.test_available
					: findWallet?.available,
			deviceProperties: req?.deviceInfo,
			balance:
				req?.userDomain === "test"
					? findWallet?.test_available
					: Number(findWallet?.available) + Number(amount),
			type: "credit",
			description: `Manual Wallet Funding${remark ? ` :${remark}` : ""}`,
			amount,
			case: "manual",
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			item_id: wallet_item_id,
			data: req?.body,
			authorizer: req?.user?._id,
		});
		await newWallet?.save();

		let pender = new PendingHistoryModel({
			data: req?.body,
			user: findWallet?.user,
			amount: Number(amount),
			statusText: "successful",
			status: true,
			type: "manual",
			action: "approved",
			wallet: newWallet,
			provider: "manual",
			authorizer: req?.user?._id,
		});

		await pender?.save();

		let update =
			req?.userDomain === "test"
				? { $inc: { test_available: Number(amount) } }
				: { $inc: { available: Number(amount) } };
		await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `manually funded ${findUser?.lastName} ${
				findUser?.firstName
			} wallet with NGN ${numberWithCommas(Number(amount).toFixed(2))}`,
			domain: req?.userDomain,
			reference: newWallet?._id,
			IdPath: "History",
			data: newWallet,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		let newNotification = new NotificationModel({
			user: req?.user?._id,
			title: "Manual",
			recipients: [findWallet?.user],
			message: `Wallet credit of NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
		});
		await newNotification?.save();

		res.json({
			msg: `${findUser?.lastName} ${
				findUser?.firstName
			} wallet funded with NGN ${numberWithCommas(Number(amount).toFixed(2))}`,
			data: newWallet,
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			let update =
				req?.userDomain === "test"
					? { $inc: { test_available: -Number(amount) } }
					: { $inc: { available: -Number(amount) } };
			await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const transferFund = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.transferFund !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"transferFund"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, type, pin } = req?.body;

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (usecase?.[0]?.cardFundingMini > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
				)}`,
				"cardFundingMini"
			);
		if (usecase?.[0]?.cardFundingMax < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
				)}`,
				"cardFundingMax"
			);

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			);

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user);
		}

		if (process.env.MY_ENV === "production")
			if (findUser?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (findUser?._id?.toString() === req?.user?._id?.toString())
			return ErrorResponse(
				res,
				404,
				"Request denied, you cannot transfer to yourself",
				"user"
			);

		var findWallet2 = await WalletModel.findOne(
			type === "wallet" ? { wallet_id: user } : { user: findUser?._id }
		);

		var findWallet = await WalletModel.findOne({ user: req?.user?._id });

		if (req?.userAuth !== "api") {
			if (findWallet?.wallet_pin) {
				if (!pin)
					return ErrorResponse(
						res,
						400,
						"Wallet transaction pin required",
						"wallet_pin"
					);
				let isMatch = await bcrypt.compare(pin, findWallet?.wallet_pin);
				if (!isMatch)
					return ErrorResponse(
						res,
						400,
						"Invalid transaction pin",
						"wallet_pin"
					);
			}
		}

		if (req?.userDomain === "test") {
			if (findWallet?.test_available === 0)
				return ErrorResponse(res, 400, "Insufficient wallet fund");
			if (findWallet?.test_available <= Number(amount))
				return ErrorResponse(res, 400, "Insufficient wallet fund");
		} else {
			if (findWallet?.available === 0)
				return ErrorResponse(res, 400, "Insufficient wallet fund");
			if (findWallet?.available <= Number(amount))
				return ErrorResponse(res, 400, "Insufficient wallet fund");
		}

		let todayT = moment();
		let dateT = todayT.startOf("day").subtract(1, "hours").toISOString();

		let findTransferCount = await PendingHistoryModel.find({
				user: req?.user?._id,
				type: "transfer",
				createdAt: {
					$gte: dateT,
				},
			}),
			limitTransfer = usecase?.[0]?.transferFundLimit || 5;

		if (findTransferCount?.length >= Number(limitTransfer))
			return ErrorResponse(
				res,
				400,
				"Tranfer limit reached",
				"transferFundLimit"
			);

		await delay(
			(findTransferCount?.length || 1 + Math.floor(Math.random() * 10) + 1) *
				1000
		);

		let timerP = usecase?.[0]?.duplicateTransactionTimer || 1;
		let todayInitP = moment(moment().subtract(timerP, "minutes"));
		let dateInitP = todayInitP.toISOString();
		let checker2 = {
			user: { $in: [req?.user?._id, findWallet2?.user] },
			createdAt: {
				$gte: dateInitP,
			},
		};
		let findTransPendingInit = await PendingTransactionModel.find(checker2);
		if (findTransPendingInit?.length > 0) {
			let newTimer = timerP * 60,
				initOne = newTimer % 60,
				initTwo = Math.floor(newTimer / 60);
			let newTimer2 = (1 + timerP) * 60,
				init2One = newTimer2 % 60,
				init2Two = Math.floor(newTimer2 / 60);

			return ErrorResponse(
				res,
				400,
				`Possible duplicate active transaction, please try again in ${
					initTwo ? `${initTwo}m` : ``
				}${initOne ? `${initTwo ? ":" : ""}${initOne}s` : ``}-${
					init2Two ? `${init2Two}m` : ``
				}${init2One ? `${init2Two ? ":" : ""}${init2One}s` : ``} time`,
				"timer"
			);
		}

		var debitWallet =
			req?.userDomain === "test"
				? findWallet?.test_available
				: findWallet?.available;

		var newPendingTransaction = new PendingTransactionModel({
			item_id: getUniquePasscode(24, "a"),
			user: req?.user?._id,
			provider: "wallet",
			type: "wallet",
			deviceProperties: req?.deviceInfo,
			properties: req?.body,
			amount,
			reference: getUniquePasscode(10),
			statusText: "pending",
			description: `Fund Transfer`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(amount),
			transactionType: "transfer",
		});
		newPendingTransaction?.save();

		var debitWallet2 =
			req?.userDomain === "test"
				? findWallet2?.test_available
				: findWallet2?.available;

		var newPendingTransaction2 = new PendingTransactionModel({
			item_id: getUniquePasscode(24, "a"),
			user: findWallet2?.user,
			provider: "wallet",
			type: "wallet",
			deviceProperties: req?.deviceInfo,
			properties: req?.body,
			amount,
			reference: getUniquePasscode(10),
			statusText: "pending",
			description: `Fund Transfer`,
			domain: req?.userDomain,
			channel: req?.userAuth,
			prevBalance: Number(debitWallet2),
			balance: Number(debitWallet2) + Number(amount),
			transactionType: "transfer",
		});
		newPendingTransaction2?.save();

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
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

		var newWallet = new WalletHistory({
			user: req?.user?._id,
			prevBalance:
				req?.userDomain === "test"
					? Number(findWallet?.test_available)
					: Number(findWallet?.available),
			balance:
				req?.userDomain === "test"
					? Number(findWallet?.test_available)
					: Number(findWallet?.available) - Number(amount),
			type: "debit",
			description: `Funds Transferred to ${findUser?.lastName} ${findUser?.firstName}`,
			item_id: wallet_item_id,
			deviceProperties: req?.deviceInfo,
			amount,
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			data: req?.body,
			status: usecase?.[0]?.autoFund !== "enable" ? false : true,
			statusText:
				usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
		});
		await newWallet?.save();

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id2 = await getSerialNo(res, WalletHistory, "WH|W", {
				user: findWallet2?.user,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet2 = new WalletHistory({
			user: findWallet2?.user,
			prevBalance:
				req?.userDomain === "test"
					? findWallet2?.test_available
					: Number(findWallet2?.available),
			balance:
				req?.userDomain === "test"
					? findWallet2?.test_available
					: Number(findWallet2?.available) + Number(amount),
			deviceProperties: req?.deviceInfo,
			type: "credit",
			description: `Funds Transferred by ${req?.user?.lastName} ${req?.user?.firstName}`,
			amount,
			item_id: wallet_item_id2,
			domain: req?.userDomain,
			channel: req?.userAuth,
			status: usecase?.[0]?.autoFund !== "enable" ? false : true,
			deviceProperties: req?.deviceInfo,
			statusText:
				usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			data: req?.body,
		});
		await newWallet2?.save();
		console.log({ usecase: usecase?.[0] }, "hi 2");

		var pender = new PendingHistoryModel({
			data: [newWallet?._id, newWallet2?._id],
			user: req?.user?._id,
			amount: Number(amount),
			statusText: "successful",
			status: true,
			type: "transfer",
			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
			wallet: newWallet?._id,
			wallet2: newWallet2?._id,
			provider: "wallet",
			channel: req?.userAuth,
		});

		await pender?.save();

		if (usecase?.[0]?.autoFund === "enable") {
			let update =
				req?.userDomain === "test"
					? { $inc: { test_available: Number(amount) } }
					: { $inc: { available: Number(amount) } };
			await WalletModel.findOneAndUpdate({ user: findWallet2?.user }, update);
			let update2 =
				req?.userDomain === "test"
					? { $inc: { test_available: -Number(amount) } }
					: { $inc: { available: -Number(amount) } };
			await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update2);
		}

		await PendingTransactionModel.deleteMany({ user: req?.user?._id });
		await PendingTransactionModel.deleteMany({ user: findWallet2?.user });

		res.json({
			msg: `${findUser?.lastName} ${findUser?.firstName} wallet ${
				usecase?.[0]?.autoFund !== "enable" ? "pending" : "credited"
			} with NGN ${numberWithCommas(Number(amount).toFixed(2))}`,
			data: newWallet,
		});
	} catch (error) {
		if (newWallet) await WalletHistory.findByIdAndDelete(newWallet?._id);
		if (newWallet2) await WalletHistory.findByIdAndDelete(newWallet2?._id);
		if (pender) {
			await PendingHistoryModel.findByIdAndDelete(pender?._id);
			if (usecase?.[0]?.autoFund === "enable") {
				let update =
					req?.userDomain === "test"
						? { $inc: { test_available: -Number(amount) } }
						: { $inc: { available: -Number(amount) } };
				await WalletModel.findOneAndUpdate({ user: findWallet2?.user }, update);
				let update2 =
					req?.userDomain === "test"
						? { $inc: { test_available: Number(amount) } }
						: { $inc: { available: Number(amount) } };
				await WalletModel.findOneAndUpdate({ user: req?.user?._id }, update2);
			}
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletBalance = async (req, res) => {
	try {
		let wallet = await WalletModel.findOne({ user: req?.user?._id }),
			cgBalance = [];

		if (req?.userAuth === "api") {
			let cgWallet = await CgBalanceModel.find({ user: req?.user?._id });

			if (cgWallet?.length > 0) {
				for (let c = 0; c < cgWallet.length; c++) {
					let datum = {
						[cgWallet?.[c]?.category?.categoryId]: cgWallet?.[c]?.volume,
					};
					cgBalance?.push(req?.userAuth === "api" ? datum : cgWallet?.[c]);
				}
			}
		}

		res.json({
			msg: "Wallet details successfully retrieved",
			data:
				req?.userAuth === "api"
					? {
							available:
								req?.userDomain === "test"
									? wallet?.test_available
									: wallet?.available,
							commission:
								req?.userDomain === "test"
									? wallet?.test_commission
									: wallet?.commission,
							bonus:
								req?.userDomain === "test" ? wallet?.test_bonus : wallet?.bonus,
							referral:
								req?.userDomain === "test"
									? wallet?.test_referral
									: wallet?.referral,
							cgBalance,
					  }
					: {
							...wallet?._doc,
							wallet_pin: wallet?.wallet_pin ? true : false,
					  },
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletUser = async (req, res) => {
	try {
		let wallet = await WalletModel.findOne({ user: req?.user?._id });
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		if (req?.userDomain === "live") {
			var tokenBiller = await BillerModel.findOne({
					billerId: { $regex: "monnify", $options: "i" },
				}),
				billerKey =
					tokenBiller?.secondApiKey ||
					envAlt?.monnifySecretKey ||
					process.env?.MONNIFY_SECRET_KEY,
				billerApi =
					tokenBiller?.apiKey ||
					envAlt?.monnifyApiKey ||
					process.env?.MONNIFY_API_KEY;

			if (billerKey && !wallet?.monnifyAccount) {
				try {
					var resAuth = await axios.post(
						`/api/v1/auth/login`,
						{},
						{
							baseURL:
								envAlt?.monnifyApiEndpoint ||
								process?.env?.MONNIFY_API_ENDPOINT,
							auth: {
								username: billerApi,
								password: billerKey,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIMonnify: error.response?.data });
					// return ErrorResponse(
					// 	res,
					// 	400,
					// 	error?.response?.data?.error_description
					// 		? error?.response?.data?.error_description
					// 		: error?.message
					// );
				}

				try {
					var resMon = await axios.get(
						`/api/v2/bank-transfer/reserved-accounts/${wallet?.wallet_id}`,
						{
							baseURL:
								envAlt?.monnifyApiEndpoint ||
								process?.env?.MONNIFY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
							},
						}
					);
					await WalletModel.findByIdAndUpdate(wallet?._id, {
						monnifyAccount: resMon?.data?.responseBody,
					});
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIMonnify: error.response?.data });
					// return ErrorResponse(
					// 	res,
					// 	400,
					// 	error?.response?.data?.responseMessage
					// 		? error?.response?.data?.responseMessage
					// 		: error?.message
					// );
				}
			}
		}
		let purchase, walletTotal, commissionTotal, bonusTotal;
		// if (!req?.query?.notransact) {
		// 	let getHistory = await WalletHistory?.find({
		// 		type: "debit",
		// 		title: "wallet",
		// 		user: req?.user?._id,
		// 		domain: req?.userDomain,
		// 		usage: { $nin: ["wallet"] },
		// 	});
		// 	let getHistoryCommission = await WalletHistory?.find({
		// 		type: "credit",
		// 		title: "commission",
		// 		user: req?.user?._id,
		// 		domain: req?.userDomain,
		// 	});
		// 	let getHistoryWallet = await WalletHistory?.find({
		// 		type: "credit",
		// 		title: "wallet",
		// 		user: req?.user?._id,
		// 		domain: req?.userDomain,
		// 	});
		// 	let getHistoryBonus = await WalletHistory?.find({
		// 		type: "credit",
		// 		title: "bonus",
		// 		user: req?.user?._id,
		// 		domain: req?.userDomain,
		// 	});
		// 	purchase = getHistory?.reduce((ac, i) => (ac += i?.amount), 0);
		// 	// console.log({ getHistory, purchase });
		// 	commissionTotal = getHistoryCommission?.reduce(
		// 		(ac, i) => (ac += i?.amount),
		// 		0
		// 	);
		// 	walletTotal = getHistoryWallet?.reduce((ac, i) => (ac += i?.amount), 0);
		// 	bonusTotal = getHistoryBonus?.reduce((ac, i) => (ac += i?.amount), 0);
		// }
		let nFind = [
				{
					$group: {
						_id: {
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					user: new mongoose.Types.ObjectId(req?.user._id),
					domain: req?.userDomain,
					status: true,
				},
			},
			lFind = {
				$match: {
					domain: req?.userDomain,
					status: true,
				},
			},
			find1 =
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? [lFind, ...nFind]
					: [mFind, ...nFind],
			find1F = [mFind, ...nFind];

		let nFind2 = [
				{
					$group: {
						_id: {
							day: {
								$dayOfYear: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			find2 =
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? [lFind, ...nFind2]
					: [mFind, ...nFind2],
			find2F = [mFind, ...nFind2];

		let dash1 = await TransactionModel.aggregate(find1);
		let dash2 = await TransactionModel.aggregate(find2);
		let dash3 = await TransactionModel.aggregate(find1F);
		let dash4 = await TransactionModel.aggregate(find2F),
			general,
			totalGeneral;
		let today = moment().utcOffset("+0100");
		let date = today
				.startOf("day")
				// .subtract(1, "hours")
				.toISOString(),
			todayCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
			),
			todayDataCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: date,
							},
							type: "data",
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: date,
							},
							type: "data",
							code: 200,
					  }
			);

		if (
			req?.user?.isAdmin &&
			!req?.query?.notransact &&
			req?.userAuth === "webadmin"
		) {
			let nFindin = [
					{
						$group: {
							_id: null,
							available: { $sum: "$available" },
							commission: { $sum: "$commission" },
							bonus: { $sum: "$bonus" },
							referral: { $sum: "$referral" },
							count: { $sum: 1 },
						},
					},
				],
				find1in = [...nFindin];

			let dash1in = await WalletModel.aggregate(find1in);

			general = { ...dash1in?.[0] };

			// 	// let getHistory = await WalletHistory?.find({
			// 	// 	type: "debit",
			// 	// 	title: "wallet",
			// 	// 	domain: req?.userDomain,
			// 	// 	usage: { $nin: ["wallet"] },
			// 	// });
			// 	// let getHistoryCommission = await WalletHistory?.find({
			// 	// 	type: "credit",
			// 	// 	title: "commission",
			// 	// 	domain: req?.userDomain,
			// 	// });
			// 	// let getHistoryWallet = await WalletHistory?.find({
			// 	// 	type: "credit",
			// 	// 	title: "wallet",
			// 	// 	domain: req?.userDomain,
			// 	// });

			// 	// let purchase = getHistory?.reduce((ac, i) => (ac += i?.amount), 0);
			// 	// // console.log({ getHistory, purchase });
			// 	// let commissionTotal = getHistoryCommission?.reduce(
			// 	// 	(ac, i) => (ac += i?.amount),
			// 	// 	0
			// 	// );
			// 	// let walletTotal = getHistoryWallet?.reduce(
			// 	// 	(ac, i) => (ac += i?.amount),
			// 	// 	0
			// 	// );

			// 	// totalGeneral = { purchase, commissionTotal, walletTotal };
		}
		// console.log({ dash2, dash1 });

		let main = {
			msg: "Wallet details successfully retrieved",
			data: {
				...wallet?._doc,
				virtual: wallet?.monnifyAccount
					? wallet?.monnifyAccount
					: req?.userDomain === "live" && billerKey
					? resMon?.data?.responseBody
						? resMon?.data?.responseBody
						: null
					: null,
				purchase,
				wallet_pin: wallet?.wallet_pin ? true : false,
				commissionTotal,
				walletTotal,
				bonusTotal,
				transactions: {
					day: dash2?.find(
						item =>
							item?._id?.day == moment().dayOfYear() &&
							item?._id?.month == moment().format("M") &&
							item?._id?.year == moment().format("YYYY")
					)?.total,
					month: dash1?.find(
						item =>
							item?._id?.month == moment().format("M") &&
							item?._id?.year == moment().format("YYYY")
					)?.total,
					total: dash1?.reduce?.((a, i) => (a += i?.total), 0),
					dayCount: todayCount?.length,
					dayDataCount: todayDataCount?.reduce((ac, i) => (ac += i?.volume), 0),
					agent:
						req?.user?.isAdmin && req?.userAuth === "webadmin"
							? {
									day: dash4?.find(
										item =>
											item?._id?.day == moment().dayOfYear() &&
											item?._id?.month == moment().format("M") &&
											item?._id?.year == moment().format("YYYY")
									)?.total,
									month: dash3?.find(
										item =>
											item?._id?.month == moment().format("M") &&
											item?._id?.year == moment().format("YYYY")
									)?.total,
									total: dash3?.reduce?.((a, i) => (a += i?.total), 0),
							  }
							: null,
				},
				general,
				totalGeneral,
			},
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletStat = async (req, res) => {
	try {
		let nFind = [
				{
					$group: {
						_id: {
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					user: new mongoose.Types.ObjectId(req?.user._id),
					domain: req?.userDomain,
					status: true,
				},
			},
			lFind = {
				$match: {
					domain: req?.userDomain,
					status: true,
				},
			},
			find1 =
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? [lFind, ...nFind]
					: [mFind, ...nFind],
			find1F = [mFind, ...nFind];

		let nFind2 = [
				{
					$group: {
						_id: {
							day: {
								$dayOfYear: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			find2 =
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? [lFind, ...nFind2]
					: [mFind, ...nFind2],
			find2F = [mFind, ...nFind2];

		let dash1 = await TransactionModel.aggregate(find1);
		let dash2 = await TransactionModel.aggregate(find2);
		let dash3 = await TransactionModel.aggregate(find1F);
		let dash4 = await TransactionModel.aggregate(find2F);
		let today = moment().utcOffset("+0100");
		let date = today
				.startOf("day")
				// .subtract(1, "hours")
				.toISOString(),
			todayCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
			),
			todayDataCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: date,
							},
							type: "data",
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: date,
							},
							type: "data",
							code: 200,
					  }
			);

		// console.log({ dash2, dash1 });
		let main = {
			msg: "Wallet details successfully retrieved",
			data: {
				day: dash2?.find(
					item =>
						item?._id?.day == moment().dayOfYear() &&
						item?._id?.month == moment().format("M") &&
						item?._id?.year == moment().format("YYYY")
				)?.total,
				month: dash1?.find(
					item =>
						item?._id?.month == moment().format("M") &&
						item?._id?.year == moment().format("YYYY")
				)?.total,
				total: dash1?.reduce?.((a, i) => (a += i?.total), 0),
				dayCount: todayCount?.length,
				dayDataCount: todayDataCount?.reduce((ac, i) => (ac += i?.volume), 0),
				agent:
					req?.user?.isAdmin && req?.userAuth === "webadmin"
						? {
								day: dash4?.find(
									item =>
										item?._id?.day == moment().dayOfYear() &&
										item?._id?.month == moment().format("M") &&
										item?._id?.year == moment().format("YYYY")
								)?.total,
								month: dash3?.find(
									item =>
										item?._id?.month == moment().format("M") &&
										item?._id?.year == moment().format("YYYY")
								)?.total,
								total: dash3?.reduce?.((a, i) => (a += i?.total), 0),
						  }
						: null,
			},
		};
		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletStatDay = async (req, res) => {
	try {
		let today = moment().utcOffset("+0100");
		let date = today
				.startOf("day")
				// .subtract(1, "hours")
				.toISOString(),
			todayCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: date,
							},
							code: 200,
					  }
			);

		let main = {
			msg: "Transaction details successfully retrieved",
			data: {
				dayCount: todayCount?.length,
				dayAmount: todayCount?.reduce((ac, i) => (ac += i?.amount), 0),
				dayDataCount: todayCount
					?.filter(it => it?.type === "data")
					?.reduce((ac, i) => (ac += i?.volume), 0),
			},
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
export const getWalletStatMonth = async (req, res) => {
	try {
		let today = moment().utcOffset("+0100");
		let dateMonth = today
				.startOf("month")
				// .subtract(1, "hours")
				.toISOString(),
			monthCount = await TransactionModel.find(
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? {
							domain: req?.userDomain,
							status: true,
							createdAt: {
								$gte: dateMonth,
							},
							code: 200,
					  }
					: {
							domain: req?.userDomain,
							status: true,
							user: req?.user?._id,
							createdAt: {
								$gte: dateMonth,
							},
							code: 200,
					  }
			);

		let main = {
			msg: "Transaction details successfully retrieved",
			data: {
				monthAmount: monthCount?.reduce((ac, i) => (ac += i?.amount), 0),
			},
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

// export const fundWalletMonnify = async (req, res) => {
// 	try {
// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		let { payment_data, amount } = req.body,
// 			errArr = [];

// var tokenBiller = await BillerModel.findOne({
// 					billerId: { $regex: "monnify", $options: "i" },
// 				}),
// 				billerKey = tokenBiller?.apiKey || process.env?.MONNIFY_SECRET_KEY,
// 				billerApi = tokenBiller?.secondApiKey || process.env?.MONNIFY_API_KEY;

// 		try {
// 			var resAuth = await axios.post(
// 				`/api/v1/auth/login`,
// 				{},
// 				{
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					auth: {
// 						username: billerApi,
// 						password: billerKey,
// 					},
// 				}
// 			);
// 		} catch (error) {
// 			console.log({ error: error.message });
// 			console.log({ errorAPIMonnify: error.response?.data });
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.error_description
// 					? error?.response?.data?.error_description
// 					: error?.message
// 			);
// 		}
// 		console.log({ req: req.header, req1: req?.headers });
// 		let dataRes = {},
// 			reference = `REF||${getUniquePasscode(10)}||${amount}`;

// 		try {
// 			let data = {
// 				email: req?.user?.email,
// 				amount,
// 				transactionReference: reference,
// 				collectionChannel: "API_NOTIFICATION",
// 				deviceInformation: {
// 					httpBrowserLanguage: "en-US",
// 					httpBrowserJavaEnabled: false,
// 					httpBrowserJavaScriptEnabled: true,
// 					httpBrowserColorDepth: 24,
// 					httpBrowserScreenHeight: 1203,
// 					httpBrowserScreenWidth: 2138,
// 					httpBrowserTimeDifference: "",
// 					userAgentBrowserValue: req?.header?.("user-agent"),
// 				},
// 			};

// 			if (!payment_data?.card_number)
// 				errArr?.push({ msg: "Card number required", param: "card_number" });
// 			if (!payment_data?.card_cvv)
// 				errArr?.push({ msg: "Card CVV required", param: "card_cvv" });
// 			if (!payment_data?.card_expiry)
// 				errArr?.push({
// 					msg: "Card expiry required",
// 					param: "card_expiry",
// 				});
// 			if (!payment_data?.card_pin)
// 				errArr?.push({
// 					msg: "Card pin required",
// 					param: "card_pin",
// 				});

// 			if (errArr?.length > 0)
// 				return ErrorResponse(res, 400, null, null, errArr);

// 			data = {
// 				...data,
// 				card: {
// 					number: payment_data?.card_number?.split(" ")?.join(""),
// 					cvv: payment_data?.card_cvv,
// 					pin: payment_data?.card_pin,
// 					expiryYear: `${moment()
// 						.format("YYYY")
// 						?.slice(0, 2)}${payment_data?.card_expiry?.split("/")[1]?.trim()}`,
// 					expiryMonth: payment_data?.card_expiry?.split("/")[0]?.trim(),
// 				},
// 			};

// 			var res3 = await axios.post(
// 				`/api/v1/merchant/cards/charge`,
// 				{ ...data },
// 				{
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					headers: {
// 						Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
// 					},
// 				}
// 			);
// 			// console.log({ res3: res3?.data?.data });

// 			dataRes = await { ...res3?.data?.responseBody };
// 		} catch (error) {
// 			console.log({ error: error?.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.responseMessage
// 					? error?.response?.data?.responseMessage
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message
// 			);
// 		}

// 		if (res3?.data?.responseBody?.status?.toLowerCase() === "success") {
// 			let successKey = ["OVERPAID", "PAID"];

// 			try {
// 				var res1 = await axios.get(`/api/v2/transactions/${reference}`, {
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					headers: {
// 						Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
// 					},
// 				});
// 				// console.log({ res1: res1?.data });
// 			} catch (error) {
// 				console.log({ error: error.response?.data });
// 				return ErrorResponse(
// 					res,
// 					400,
// 					error?.response?.data?.message
// 						? error?.response?.data?.message
// 						: error?.message
// 				);
// 			}
// 			if (!successKey?.includes(res1?.data?.responseBody?.paymentStatus))
// 				return ErrorResponse(res, 400, "Transaction not found");

// 			if (successKey?.includes(res1?.data?.responseBody?.paymentStatus)) {
// 				let checkCard = await CardModel.findOne({
// 					card_number: payment_data?.card_number,
// 					user: req?.user?._id,
// 				});

// 				if (!checkCard) {
// 					let newCard = new CardModel({
// 						card_number: payment_data?.card_number,
// 						card_cvv: payment_data?.card_cvv,
// 						card_expiry: payment_data?.card_expiry,
// 						user: req?.user?._id,
// 					});

// 					await newCard?.save();
// 				}

// 				var walletId = await WalletModel.findOne({ user: req?.user?._id });

// 				var newWallet = new WalletHistory({
// 					user: req?.user?._id,
// 					prevBalance: walletId?.available,
// 					balance: walletId?.available + Number(amount),
// 					type: "credit",
// 					title: "wallet",
// 					usage: "wallet",
// 					description: "User funded wallet",
// 					data: dataRes,
// 					amount,
// 				});
// 				await newWallet?.save();
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available: Number(walletId?.available) + Number(amount),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}

// 		res.json({
// 			msg: `Your wallet funding ${res3?.data?.responseBody?.message}`,
// 			data: newWallet ? newWallet : dataRes,
// 			status: res3?.data?.responseBody?.message,
// 		});
// 	} catch (error) {
// 		if (newWallet) {
// 			await WalletHistory.findByIdAndDelete(newWallet?._id);
// 			await WalletModel.findOneAndUpdate(
// 				{ user: req?.user?._id },
// 				{
// 					available: Number(walletId?.available) - Number(amount),
// 				},
// 				{ new: true }
// 			);
// 		}
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

// export const updateWalletFundingMonnify = async (req, res) => {
// 	try {
// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		let { reference, token, tokenId } = req.body;

// 		let data = { transactionReference: reference, tokenId, token };

// 	var tokenBiller = await BillerModel.findOne({
// 					billerId: { $regex: "monnify", $options: "i" },
// 				}),
// 				billerKey = tokenBiller?.apiKey || process.env?.MONNIFY_SECRET_KEY,
// 				billerApi = tokenBiller?.secondApiKey || process.env?.MONNIFY_API_KEY;

// 		try {
// 			var resAuth = await axios.post(
// 				`/api/v1/auth/login`,
// 				{},
// 				{
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					auth: {
// 						username: billerApi,
// 						password: billerKey,
// 					},
// 				}
// 			);
// 		} catch (error) {
// 			console.log({ error: error.message });
// 			console.log({ errorAPIMonnify: error.response?.data });
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.error_description
// 					? error?.response?.data?.error_description
// 					: error?.message
// 			);
// 		}

// 		try {
// 			var res3 = await axios.post(
// 				`/api/v1/merchant/cards/otp/authorize`,
// 				{ ...data },
// 				{
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					headers: {
// 						Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
// 					},
// 				}
// 			);
// 		} catch (error) {
// 			console.log({ error: error.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.data?.message
// 					? error?.response?.data?.data?.message
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message
// 			);
// 		}

// 		if (res3?.data?.responseBody?.status?.toLowerCase() === "success") {
// 			let successKey = ["OVERPAID", "PAID"];

// 			try {
// 				var res1 = await axios.get(`/api/v2/transactions/${reference}`, {
// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
// 					headers: {
// 						Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
// 					},
// 				});
// 				// console.log({ res1: res1?.data });
// 			} catch (error) {
// 				console.log({ error: error.response?.data });
// 				return ErrorResponse(
// 					res,
// 					400,
// 					error?.response?.data?.message
// 						? error?.response?.data?.message
// 						: error?.message
// 				);
// 			}
// 			if (!successKey?.includes(res1?.data?.responseBody?.paymentStatus))
// 				return ErrorResponse(res, 400, "Transaction not found");
// 		}

// 		res.json({
// 			msg: `Your wallet funding ${res3?.data?.responseBody?.message}`,
// 			data: res3?.data?.responseBody,
// 		});
// 	} catch (error) {
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

export const getCardSaved = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let cards = await CardModel.find({ user: req?.user?._id });

		res.json({ msg: "Saved card successfully retrieved", data: cards });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteCardSaved = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let checkBank = await CardModel.findOne({
			user: req?.user?._id,
			_id: req?.query?.cardId,
		});

		if (checkBank) await CardModel.findByIdAndDelete(checkBank?._id);
		else return ErrorResponse(res, 404, "Card not found", "card");

		res.json({
			msg: `${checkBank?.card_number}, deleted`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletManualHistory = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		let find = { case: "manual", domain: req?.userDomain },
			{ type, search, startDate, endDate } = req?.query;

		if (type && ["credit", "debit"]?.includes(type?.toLowerCase()))
			find = { ...find, type: type?.toLowerCase() };

		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let find2 = [
				{
					item_id: search,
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
			WalletHistory.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query.populate("transaction").populate({
			path:
				req?.user?.isAdmin && req?.userAuth === "webadmin"
					? "user authorizer"
					: "user",
			select: "firstName lastName email telephone wallet privilege",
			populate: {
				path: "wallet",
				select: "wallet_id",
			},
		});

		let totalData = await WalletHistory.find(find),
			total = totalData
				?.filter(it => it?.amount)
				?.reduce((ac, i) => (ac += i?.amount), 0);

		let paginate = pagination(
			totalData?.length,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		let main = {
			msg: "Wallet successfully retrieved",
			data,
			paginate,
			search,
			total,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletBonusHistory = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		let find = {
			domain: req?.userDomain,
		};

		let { search, type, startDate, endDate } = req?.query;

		if (type && ["credit", "debit"]?.includes(type?.toLowerCase()))
			find = { ...find, type: type?.toLowerCase() };

		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let searchUsers = await UserModel.find({
					$or: [
						{
							firstName: search,
						},
						{
							lastName: search,
						},
						{ email: search },
						{ telephone: search },
					],
				}),
				users = [];

			for (let i = 0; i < searchUsers.length; i++) {
				users?.push(searchUsers?.[i]?._id);
			}

			let find2 = [
				{
					item_id: search,
				},
				{
					description: { $regex: search, $options: "i" },
				},
				{
					title: { $regex: search, $options: "i" },
				},
				{
					category: { $regex: search, $options: "i" },
				},
			];
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						amount: search,
					},
				];
			}
			if (searchUsers?.length > 0)
				find2 = [...find2, { recipient: { $in: users } }];
			find = {
				...find,
				$or: [...find2],
			};
		}

		let features = new APIfeatures(
			BonusModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query.populate(
			"user recipients",
			"firstName lastName avatar wallet email telephone privilege"
		);

		let totalData = await BonusModel.find(find),
			total = totalData
				?.filter(it => it?.amount)
				?.reduce((ac, i) => (ac += i?.amount), 0);

		let paginate = pagination(
			totalData?.length,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		let main = {
			msg: "Bonus successfully retrieved",
			data,
			paginate,
			search,
			total,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateVirtualAccount = async (req, res) => {
	try {
		let { firstName, lastName, email } = req.user;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			findUser = await UserModel.findById(req?.user?._id);

		var usecase = await UseCaseModel.find();

		if (!findUser?.bvnNumber || !findUser?.ninNumber)
			return ErrorResponse(
				res,
				400,
				"Please update your profile BVN/NIN Number to proceed",
				"bvnNumber/ninNumber"
			);
		var reverseConvertBVN, reverseConvertNIN;
		if (findUser?.bvnNumber)
			reverseConvertBVN = Buffer.from(findUser?.bvnNumber, "base64").toString(
				"binary"
			);
		if (findUser?.ninNumber)
			reverseConvertNIN = Buffer.from(findUser?.ninNumber, "base64").toString(
				"binary"
			);

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		var envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "monnify", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.monnifySecretKey ||
				process.env?.MONNIFY_SECRET_KEY,
			billerApi =
				tokenBiller?.secondApiKey ||
				envAlt?.monnifyApiKey ||
				process.env?.MONNIFY_API_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
				accountReference: wallet?.wallet_id,
				accountName: `${lastName} ${firstName}`,
				currencyCode: "NGN",
				contractCode:
					envAlt?.monnifyContractCode || process?.env?.MONNIFY_CONTRACT_CODE,
				customerEmail: email,
				customerName: `${lastName} ${firstName}`,
				// getAllAvailableBanks: true,
				getAllAvailableBanks: false,
				preferredBanks: ["035", "232", "50515"],
			},
			pending_deficit = 0,
			bvnCharge = 0,
			ninCharge = 0;

		if (reverseConvertBVN) {
			data.bvn = reverseConvertBVN;
			let amt = Number(usecase?.[0]?.bvnCharge) || 10;
			bvnCharge = amt;
			pending_deficit += amt;
		}
		if (reverseConvertNIN) {
			data.nin = reverseConvertNIN;
			let amt = Number(usecase?.[0]?.ninCharge) || 60;
			ninCharge = amt;
			pending_deficit += amt;
		}

		if (data?.bvn || data?.nin) {
			try {
				var resAuth = await axios.post(
					`/api/v1/auth/login`,
					{},
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						auth: {
							username: billerApi,
							password: billerKey,
						},
					}
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIMonnify: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.error_description
						? error?.response?.data?.error_description
						: error?.message
				);
			}

			try {
				var resMonCheck = await axios.get(
					`/api/v2/bank-transfer/reserved-accounts/${wallet?.wallet_id}`,
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
						},
					}
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIMonnify: error.response?.data });
			}

			if (!resMonCheck?.data?.responseBody) {
				try {
					var resMon = await axios.post(
						`/api/v2/bank-transfer/reserved-accounts`,
						data,
						{
							baseURL:
								envAlt?.monnifyApiEndpoint ||
								process?.env?.MONNIFY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
							},
						}
					);
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIMonnify: error.response?.data });
					return ErrorResponse(
						res,
						400,
						error?.response?.data?.responseMessage
							? error?.response?.data?.responseMessage
							: error?.message
					);
				}
			}
		}

		if (pending_deficit > 0) {
			await WalletModel.findByIdAndUpdate(wallet?._id, {
				pending_deficit,
				pending_reason: "Account BVN/NIN Linking",
			});
		}

		res.status(201).json({
			status: "Okay",
			msg: resMonCheck?.data?.responseBody
				? `Virtual account exist`
				: `Virtual account successfully generated`,
			data: resMonCheck?.data?.responseBody
				? resMonCheck?.data?.responseBody
				: null,
		});
	} catch (error) {
		console.log(error.message);

		if (billerKey) {
			if (resMon?.data?.responseBody) {
				await axios.delete(
					`/api/v1/bank-transfer/reserved-accounts/reference/${wallet?.wallet_id}`,
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
						},
					}
				);
			}
		}
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateWalletAccount = async (req, res) => {
	try {
		let { email, telephone } = req.body;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		let user = await UserModel.findOne({ email });

		if (!user) return ErrorResponse(res, 404, "User does not exist", "email");

		var wallet = await WalletModel.findOne({ user: user?._id });

		if (wallet) return ErrorResponse(res, 404, "User wallet exist", "wallet");

		try {
			var levelCheck = 1;
			do {
				var wallet_id =
					levelCheck === 1 && telephone
						? telephone?.slice(telephone?.length - 10)
						: getUniquePasscode(10);

				var checkWalletId = await WalletModel.findOne({ wallet_id });
				levelCheck = levelCheck + 1;
			} while (checkWalletId);

			var newWallet = new WalletModel({
				user: user?._id,
				wallet_id,
			});
			await newWallet.save();
		} catch (error) {
			await WalletModel.findByIdAndDelete(newWallet?._id);
			console.log({ error: error.message });
			if (error) return ErrorResponse(res, 400, error.message, "wallet");
		}

		res.status(201).json({
			status: "Okay",
			msg: wallet
				? `Wallet account exist`
				: `Wallet account successfully generated`,
			data: newWallet,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const WebhookFlutterwave = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "flutterwave", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.flutterwaveSecretKey ||
				process.env?.FLUTTERWAVE_SECRET_KEY,
			billerApi =
				tokenBiller?.secondApiKey ||
				envAlt?.flutterwavePublicKey ||
				process.env?.FLUTTERWAVE_PUBLIC_KEY;
		let hash = billerApi;

		let { data, event } = req?.body;
		console.log(
			{ body: data, event, headers: req.headers["verif-hash"], hash },
			"flutterwave-webhook"
		);

		if (hash !== req.headers["verif-hash"]) {
			return ErrorResponse(res, 400, "Invalid signature");
		}

		var usecase = await UseCaseModel.find();

		let userFind = await UserModel.findOne({ email: data?.customer?.email });

		var walletId = await WalletModel.findOne({
			user: userFind?._id,
		});

		let findPender = await PendingHistoryModel?.findOne({
			"data.flw_ref": data?.flw_ref,
		});

		if (!findPender && walletId && data?.status?.includes("success")) {
			const flw = new Flutterwave(billerApi, billerKey);

			try {
				const transactionId = data?.id;
				var res1 = await flw.Transaction.verify({
					id: transactionId?.toString(),
				});
			} catch (error) {
				console.log({ error: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.message
						? error?.response?.data?.message
						: error?.message
				);
			}

			if (res1 && res1?.data?.status === "successful") {
				try {
					let today = moment(moment().subtract(24, "hours"));
					let date = today.toISOString();
					var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
						user: walletId?.user,
						title: "wallet",
						createdAt: {
							$gte: date,
						},
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message);
				}

				let factorAmount = Number(data?.amount) - Number(data?.app_fee);

				var newWallet = new WalletHistory({
					user: walletId?.user,
					prevBalance: walletId?.available,
					balance: walletId?.available + Number(factorAmount),
					type: "credit",
					title: "wallet",
					usage: "wallet",
					description: `User funded wallet through ${data?.payment_type}, (flutterwave)`,
					data,
					amount: Number(factorAmount),
					item_id: wallet_item_id,
					status: usecase?.[0]?.autoFund !== "enable" ? false : true,
					statusText:
						usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
				});
				await newWallet?.save();
				if (usecase?.[0]?.autoFund === "enable") {
					await WalletModel.findOneAndUpdate(
						{ user: walletId?.user },
						{
							// available: Number(walletId?.available) + Number(factorAmount),
							$inc: { available: Number(factorAmount) },
						},
						{ new: true }
					);
				}
				req.user = userFind;

				await referralSystem(
					req,
					res,
					usecase,
					factorAmount,
					"flutterwave",
					"wallet"
				);

				if (walletId?.pending_deficit > 0)
					AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");

				let newNotification = new NotificationModel({
					user: walletId?.user,
					title: "Flutterwave",
					recipients: [walletId?.user],
					message: `Wallet funding ${
						data?.payment_type
					} of NGN ${numberWithCommas(factorAmount)} ${data?.status}: ${
						data?.narration
					}`,
				});
				await newNotification?.save();

				let dd = {
					data,
					user: walletId?.user,
					amount: factorAmount,
					statusText: data?.status,
					status: true,
					type: data?.payment_type,
					action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
					provider: "flutterwave",
				};
				let pender = new PendingHistoryModel(
					newWallet ? { ...dd, wallet: newWallet } : dd
				);

				await pender?.save();
			}
		}
		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const WebhookLinkPaystack = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "paystack", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey || envAlt?.paystackKey || process.env?.PAYSTACK_KEY;

		let hash = crypto
			.createHmac("sha512", billerKey)
			.update(JSON.stringify(req.body))
			.digest("hex");
		let { event, data } = req?.body;
		console.log({ data, event }, "webhook");

		if (hash !== req.headers["x-paystack-signature"]) {
			return ErrorResponse(res, 400, "Invalid signature");
		}
		let eventSplit = event?.split(".");

		if (eventSplit?.[0] === "customeridentification") {
			let user = await UserModel?.findOne({ email: data?.email }),
				wallet = await WalletModel?.findOne({ user: user?._id });

			await WalletModel?.findByIdAndUpdate(
				wallet?._id,
				{
					customeridentification:
						eventSplit?.[1] === "failed"
							? { ...data, reason: req?.body?.reason }
							: data,
				},
				{ new: true }
			);
			if (eventSplit?.[1] === "failed") {
				let findAgent = await UserModel?.findOne({ isAdmin: true });
				let newNotification = new NotificationModel({
					user: user?._id,
					title: "Paystack",
					recipients: [findAgent?._id, user?._id],
					message: `Customer identification failed: ${req?.body?.reason}`,
				});

				await newNotification?.save();
			}
		}

		if (eventSplit?.[0] === "charge") {
			let findPender = await PendingHistoryModel?.findOne({
				"data?.authorization?.authorization_code":
					data?.authorization?.authorization_code,
			});
			if (findPender) {
				if (findPender?.statusText?.toLowerCase() !== "success") {
					await PendingHistoryModel?.findByIdAndUpdate(
						findPender?._id,
						{
							status:
								eventSplit?.[1]?.toLowerCase() === "success" ? true : false,
							statusText: eventSplit?.[1],
							data: req?.body?.reason
								? { ...data, reason: req?.body?.reason }
								: data,
						},
						{ new: true }
					);
					if (eventSplit?.[1] === "success") {
						var walletId = await WalletModel.findOne({
							user: findPender?.user,
						});

						try {
							let today = moment(moment().subtract(24, "hours"));
							let date = today.toISOString();
							var wallet_item_id = await getSerialNo(
								res,
								WalletHistory,
								`WH|W`,
								{
									user: findPender?.user,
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

						var newWallet = new WalletHistory({
							user: findPender?.user,
							prevBalance: walletId?.available,
							balance: walletId?.available + Number(findPender?.amount),
							type: "credit",
							title: "wallet",
							usage: "wallet",
							description: `User funded wallet: ${data?.gateway_response} through card payment`,
							data: dataRes,
							amount: findPender?.amount,
							item_id: wallet_item_id,
						});
						await newWallet?.save();
						await WalletModel.findOneAndUpdate(
							{ user: findPender?.user },
							{
								// available:
								// 	Number(walletId?.available) + Number(findPender?.amount),
								$inc: { available: Number(findPender?.amount) },
							},
							{ new: true }
						);
					}
					let newNotification = new NotificationModel({
						user: findPender?.user,
						title: "Paystack",
						recipients: [findPender?.user],
						message: `Transaction wallet funding of NGN ${numberWithCommas(
							findPender?.amount
						)} ${eventSplit?.[1]}: ${data?.gateway_response}`,
					});
					await newNotification?.save();
				}
			}
			if (!findPender) {
				let userFind = await UserModel?.findOne({
					email: data?.customer?.email,
				});
				if (eventSplit?.[1] === "success") {
					var walletId = await WalletModel.findOne({ user: userFind?._id });

					try {
						let today = moment(moment().subtract(24, "hours"));
						let date = today.toISOString();
						var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
							user: userFind?._id,
							title: "wallet",
							createdAt: {
								$gte: date,
							},
						});
					} catch (error) {
						console.log({ error: error.message });
						return ErrorResponse(res, 400, error.message);
					}

					var newWallet = new WalletHistory({
						user: userFind?._id,
						prevBalance: walletId?.available,
						balance: walletId?.available + Number(data?.amount / 100),
						type: "credit",
						title: "wallet",
						usage: "wallet",
						description: "User funded wallet through card payment",
						data,
						amount: Number(data?.amount / 100),
						item_id: wallet_item_id,
					});
					await newWallet?.save();
					await WalletModel.findOneAndUpdate(
						{ user: userFind?._id },
						{
							// available:
							// Number(walletId?.available) + Number(data?.amount / 100),
							$inc: { available: Number(data?.amount / 100) },
						},
						{ new: true }
					);

					req.user = userFind;

					await referralSystem(
						req,
						res,
						usecase,
						data?.amount / 100,
						"paystack",
						"wallet"
					);

					if (walletId?.pending_deficit > 0)
						AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");

					let pender = new PendingHistoryModel({
						data: data,
						user: userFind?._id,
						amount: data?.amount / 100,
						statusText: data?.status,
						status: true,
					});

					await pender?.save();
				}
				let newNotification = new NotificationModel({
					user: userFind?._id,
					title: "Paystack",
					recipients: [userFind?._id],
					message: `Wallet funding of NGN ${numberWithCommas(
						data?.amount / 100
					)} ${eventSplit?.[1]}: ${data?.reason}`,
				});
				await newNotification?.save();
			}
		}

		if (eventSplit?.[0] === "transfer") {
			let findPender = await PendingHistoryModel?.findOne({
				"data?.transfer_code": data?.transfer_code,
			});

			if (findPender?.statusText?.toLowerCase() !== "success") {
				await PendingHistoryModel?.findByIdAndUpdate(
					findPender?._id,
					{
						status: eventSplit?.[1]?.toLowerCase() === "success" ? true : false,
						statusText: eventSplit?.[1],
						data: req?.body?.reason
							? { ...data, reason: req?.body?.reason }
							: data,
					},
					{ new: true }
				);
			}

			let newNotification = new NotificationModel({
				user: findPender?.user,
				title: "Paystack",
				recipients: [findPender?.user],
				message: `Withdrawal of NGN ${numberWithCommas(findPender?.amount)} ${
					eventSplit?.[1]
				}: ${data?.reason}`,
			});
			await newNotification?.save();
		}

		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

const computeHash = async requestBody => {
	let envAltMain = await EnvAlt.find({}),
		envAlt = envAltMain[0];
	var tokenBiller = await BillerModel.findOne({
			billerId: { $regex: "monnify", $options: "i" },
		}),
		billerKey =
			tokenBiller?.apiKey ||
			envAlt?.monnifySecretKey ||
			process.env?.MONNIFY_SECRET_KEY;
	const result = sha512.sha512.hmac(billerKey, requestBody);
	return result;
};

export const WebhookMonnify = async (req, res) => {
	try {
		let hash = await computeHash(JSON.stringify(req?.body));

		if (hash !== req.headers["monnify-signature"]) {
			return ErrorResponse(res, 400, "Invalid signature");
		}
		let { eventData, eventType } = req?.body;
		console.log(
			{ body: eventData, customer: eventData?.customer, eventType },
			"monnify-webhook"
		);

		var usecase = await UseCaseModel.find(),
			walletId;

		let userId = await UserModel.findOne({
			email: eventData?.customer?.email?.toLowerCase(),
		});

		if (eventData?.product?.type?.toUpperCase() === "RESERVED_ACCOUNT") {
			walletId = await WalletModel.findOne({
				wallet_id: eventData?.product?.reference,
			});
		} else {
			if (userId) {
				walletId = await WalletModel.findOne({ user: userId?._id });
			}
		}

		let findPender = await PendingHistoryModel?.findOne({
			"data.transactionReference": eventData?.transactionReference,
		});

		if (!findPender && walletId) {
			try {
				let today = moment(moment().subtract(24, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user: walletId?.user,
					title: "wallet",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(eventData?.settlementAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `User funded wallet through ${
					eventData?.product?.type?.toUpperCase() === "RESERVED_ACCOUNT"
						? "virtual account"
						: eventData?.paymentMethod?.trim()?.toLowerCase()
				}`,
				data: eventData,
				amount: Number(eventData?.settlementAmount),
				item_id:
					eventData?.product?.type?.toUpperCase() !== "RESERVED_ACCOUNT"
						? eventData?.product?.reference?.includes("WH|W")
							? eventData?.product?.reference
							: wallet_item_id
						: wallet_item_id,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						// available:
						// 	Number(walletId?.available) + Number(eventData?.settlementAmount)
						$inc: { available: Number(eventData?.settlementAmount) },
					},
					{ new: true }
				);
			}

			req.user = userId;

			await referralSystem(
				req,
				res,
				usecase,
				eventData?.settlementAmount,
				"monnify",
				"wallet"
			);

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");

			let pender = new PendingHistoryModel({
				data: eventData,
				user: walletId?.user,
				amount: eventData?.settlementAmount,
				statusText: eventType,
				status: true,
				type:
					eventData?.product?.type?.toUpperCase() === "RESERVED_ACCOUNT"
						? "virtual"
						: eventData?.paymentMethod?.trim()?.toLowerCase(),
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "monnify",
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "Monnify",
				recipients: [walletId?.user],
				message: `Wallet funding ${
					eventData?.paymentMethod
				} of NGN ${numberWithCommas(
					eventData?.settlementAmount
				)} ${eventType}: ${eventData?.paymentDescription}`,
			});
			await newNotification?.save();
		}
		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

const computeHashBudpay = async (requestBody, billerKey) => {
	const result = sha512.sha512.hmac(billerKey, requestBody);
	return result;
};

export const WebhookBudpay = async (req, res) => {
	try {
		let { data } = req?.body;
		console.log(
			{
				main: req?.body,
				customer: req?.body?.data?.customer,
				header: req?.header,
				headers: req?.headers,
			},
			"budpay-webhook"
		);

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var billerKey = envAlt?.budpaySecretKey || process.env?.BUDPAY_SECRET_KEY;

		let hash = await computeHashBudpay(JSON.stringify(req?.body), billerKey);
		let hash2 = crypto
			.createHmac("sha512", billerKey)
			.update(JSON.stringify(req.body))
			.digest("hex");
		console.log({ hashSha: hash, hashCrypto: hash2 }, "budpay");
		// if (hash !== req.headers["payloadsignature"]) {
		// 	return ErrorResponse(res, 400, "Invalid signature");
		// }

		let userFind = await UserModel.findOne({
			email: data?.customer?.email?.toLowerCase(),
			// telephone: data?.customer?.phone,
		});
		console.log({ user: userFind?.email }, "budpay");
		var usecase = await UseCaseModel.find();

		var walletId = await WalletModel.findOne({
				user: userFind?._id,
			}),
			mainAmount = data?.amount,
			fundCharge = 0;

		if (
			!isNaN(usecase?.[0]?.fundWalletCharges) &&
			Number(mainAmount) > Number(usecase?.[0]?.fundWalletCharges)
		) {
			mainAmount = Number(mainAmount) - Number(usecase?.[0]?.fundWalletCharges);
			fundCharge = Number(usecase?.[0]?.fundWalletCharges);
		}

		let findPender = await PendingHistoryModel?.findOne({
			"data.reference": data?.reference,
		});

		if (!findPender && walletId && data?.status === "success" && userFind) {
			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(mainAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `Linked Account Funding: ${data?.channel?.replace(
					"_",
					" "
				)}`,
				data,
				amount: Number(mainAmount),
				item_id: data?.reference,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText:
					usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						// available: Number(walletId?.available) + Number(mainAmount)
						$inc: { available: Number(mainAmount) },
					},
					{ new: true }
				);
			}

			let pender = new PendingHistoryModel({
				data: data,
				user: walletId?.user,
				amount: mainAmount,
				statusText: data?.status,
				status: true,
				type: data?.channel,
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "budpay",
				gain: fundCharge,
				reference: data?.reference,
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "Budpay",
				recipients: [walletId?.user],
				message: `Wallet funding ${data?.channel} of NGN ${numberWithCommas(
					mainAmount
				)} ${data?.status}: ${data?.message}`,
			});

			await newNotification?.save();
			req.user = userFind;

			await referralSystem(req, res, usecase, mainAmount, "budpay", "wallet");

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");
		}
		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const fundWallet = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "paystack", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey || envAlt?.paystackKey || process.env?.PAYSTACK_KEY;

		if (usecase?.[0]?.fundWallet !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWallet"
			);

		if (usecase?.[0]?.fundWalletPaystack !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWalletPaystack"
			);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"paystack"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var { reference } = req.body;
		console.log({ paystack: req?.body });
		let dataRes = {};

		try {
			var res1 = await axios.get(`/transaction/verify/${reference}`, {
				baseURL: "https://api.paystack.co",
				headers: { Authorization: `Bearer ${billerKey}` },
			});
			// console.log({ res1: res1?.data });
			dataRes = res1?.data?.data;
		} catch (error) {
			console.log({ error: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message,
				"paystack"
			);
		}
		if (!res1?.data?.status)
			return ErrorResponse(res, 400, "Transaction not found");

		if (res1?.data?.data?.status !== "success")
			return ErrorResponse(
				res,
				400,
				res1?.data?.data?.gateway_response,
				"payment"
			);

		// console.log({ dataRes });

		if (dataRes?.status === "success") {
			var walletId = await WalletModel.findOne({ user: req?.user?._id });

			try {
				let today = moment(moment().subtract(24, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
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
			let checkRef = `WH|W`?.split("|")?.join(""),
				refDate = reference?.split(checkRef)?.[1],
				refDate2 = refDate?.indexOf(moment()?.format("YYYY")),
				refDate3 = refDate?.slice(0, refDate2),
				refDate4 = refDate?.slice(refDate2),
				newCheckRef = `WH|W|${refDate3}|${refDate4}`;

			var newWallet = new WalletHistory({
				user: req?.user?._id,
				prevBalance: walletId?.available,
				balance:
					walletId?.available +
					Number(Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)),
				type: "credit",
				deviceProperties: req?.deviceInfo,
				title: "wallet",
				usage: "wallet",
				description: "User funded wallet through card payment(paystack)",
				data: dataRes,
				amount: Number(
					Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)
				),
				item_id: reference?.includes(checkRef) ? newCheckRef : wallet_item_id,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{
						// available:
						// 	Number(walletId?.available) +
						// 	Number(
						// 		Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)
						// 	)
						$inc: {
							available: Number(
								Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)
							),
						},
					},
					{ new: true }
				);
			}
			await referralSystem(
				req,
				res,
				usecase,
				dataRes?.amount / 100,
				"paystack",
				"wallet"
			);
		}
		console.log({
			msg: `Your wallet funding ${
				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
			}`,
			data: newWallet ? newWallet : dataRes,
			status: dataRes?.gateway_response
				? dataRes?.gateway_response
				: dataRes?.status,
		});

		let dd = {
			data: dataRes,
			user: req?.user?._id,
			amount: Number(dataRes?.amount / 100),
			statusText: dataRes?.status,
			type: "card",
			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
			provider: "paystack",
		};
		var pender = new PendingHistoryModel(
			dataRes?.status === "success" ? { ...dd, wallet: newWallet?._id } : dd
		);

		await pender?.save();

		res.json({
			msg: `Your wallet funding ${
				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
			}`,
			data: newWallet ? newWallet : dataRes,
			status: dataRes?.gateway_response
				? dataRes?.gateway_response
				: dataRes?.status,
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			if (usecase?.[0]?.autoFund !== "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{
						// available: Number(walletId?.available) - Number(amount)
						$inc: { available: -Number(amount) },
					},
					{ new: true }
				);
			}
		}
		if (pender) await PendingHistoryModel.findByIdAndDelete(pender?._id);
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

// export const fundWallet = async (req, res) => {
// 	try {
// 		var usecase = await UseCaseModel.find();

// 		if (usecase?.[0]?.fundWallet !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWallet"
// 			);

// 		if (usecase?.[0]?.fundWalletPaystack !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWalletPaystack"
// 			);

// 		if (req?.userDomain === "test")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service not available for test channel",
// 				"domain"
// 			);

// var tokenBiller = await BillerModel.findOne({
// 	billerId: { $regex: "paystack", $options: "i" },
// }),
// billerKey = tokenBiller?.apiKey || process.env?.PAYSTACK_KEY

// 		if (!billerKey)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"paystack"
// 			);

// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		var { payment_data, amount } = req.body,
// 			errArr = [];

// 		if (Number(amount) <= 0)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"Invalid amount, kindly double check",
// 				"amount"
// 			);

// 		if (usecase?.[0]?.cardFundingMini > Number(amount))
// 			return ErrorResponse(
// 				res,
// 				400,
// 				`Minimum amount that can be initiated is NGN ${numberWithCommas(
// 					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
// 				)}`,
// 				"cardFundingMini"
// 			);
// 		if (usecase?.[0]?.cardFundingMax < Number(amount))
// 			return ErrorResponse(
// 				res,
// 				400,
// 				`Maximum amount that can be initiated is NGN ${numberWithCommas(
// 					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
// 				)}`,
// 				"cardFundingMax"
// 			);

// 		let dataRes = {},
// 			reference = `REF-${getUniquePasscode(10)}-${amount}-${Date.now()}`;

// 		try {
// 			let data = {
// 				email: req?.user?.email,
// 				amount: Number(amount) * 100,
// 				reference,
// 			};

// 			if (!payment_data?.card_number)
// 				errArr?.push({ msg: "Card number required", param: "card_number" });
// 			if (!payment_data?.card_cvv)
// 				errArr?.push({ msg: "Card CVV required", param: "card_cvv" });
// 			if (!payment_data?.card_expiry)
// 				errArr?.push({
// 					msg: "Card expiry required",
// 					param: "card_expiry",
// 				});

// 			if (errArr?.length > 0)
// 				return ErrorResponse(res, 400, null, null, errArr);

// 			data = {
// 				...data,
// 				card: {
// 					number: payment_data?.card_number?.split(" ")?.join(""),
// 					cvv: payment_data?.card_cvv,
// 					expiry_year: `${moment()
// 						.format("YYYY")
// 						?.slice(0, 2)}${payment_data?.card_expiry?.split("/")[1]?.trim()}`,
// 					expiry_month: payment_data?.card_expiry?.split("/")[0]?.trim(),
// 				},
// 			};

// 			var res3 = await axios.post(
// 				`/charge`,
// 				{ ...data },
// 				{
// 					baseURL: "https://api.paystack.co",
// 					headers: { Authorization: `Bearer ${billerKey}` },
// 				}
// 			);

// 			dataRes = await { ...res3?.data?.data };
// 		} catch (error) {
// 			console.log({ error: error.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.data?.message
// 					? error?.response?.data?.data?.message
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message,
// 				"paystack"
// 			);
// 		}

// 		try {
// 			var res1 = await axios.get(`/transaction/verify/${reference}`, {
// 				baseURL: "https://api.paystack.co",
// 				headers: { Authorization: `Bearer ${billerKey}` },
// 			});
// 			// console.log({ res1: res1?.data });
// 		} catch (error) {
// 			console.log({ error: error.response?.data });
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message,
// 				"paystack"
// 			);
// 		}
// 		if (!res1?.data?.status)
// 			return ErrorResponse(res, 400, "Transaction not found");

// 		if (dataRes?.status === "success") {
// 			let checkCard = await CardModel.findOne({
// 				card_number: payment_data?.card_number,
// 				user: req?.user?._id,
// 			});

// 			if (!checkCard) {
// 				try {
// 					var resBrand = await axios.get(
// 						`/decision/bin/${payment_data?.card_number
// 							?.split(" ")
// 							?.join("")
// 							?.slice(0, 6)}`,
// 						{
// 							baseURL: "https://api.paystack.co",
// 							headers: { Authorization: `Bearer ${billerKey}` },
// 						}
// 					);
// 					// console.log({ res1: res1?.data });
// 				} catch (error) {
// 					console.log({ error: error.response?.data });
// 					return ErrorResponse(
// 						res,
// 						400,
// 						error?.response?.data?.message
// 							? error?.response?.data?.message
// 							: error?.message,
// 						"paystack"
// 					);
// 				}

// 				let newCard = new CardModel({
// 					card_number: payment_data?.card_number,
// 					card_cvv: payment_data?.card_cvv,
// 					card_expiry: payment_data?.card_expiry,
// 					user: req?.user?._id,
// 					brand: resBrand?.data?.data?.brand,
// 					bank: resBrand?.data?.data?.bank,
// 				});

// 				await newCard?.save();
// 			}
// 		}

// 		if (dataRes?.status === "success") {
// 			var walletId = await WalletModel.findOne({ user: req?.user?._id });

// 			try {
// 				var wallet_item_id = await getSerialNo(
// 					res,
// 					WalletHistory,
// 					`WH|W`,
// 					{
// 						user: req?.user?._id,
// 						title: "wallet",
// 					}
// 				);
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}

// 			var newWallet = new WalletHistory({
// 				user: req?.user?._id,
// 				prevBalance: walletId?.available,
// 				balance:
// 					walletId?.available +
// 					Number(Number(amount) - Number(dataRes?.fees / 100)),
// 				type: "credit",
// 				title: "wallet",
// 				usage: "wallet",
// 				description: "User funded wallet through card payment(paystack)",
// 				data: dataRes,
// 				amount: Number(Number(amount) - Number(dataRes?.fees / 100)),
// 				item_id: wallet_item_id,
// 				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
// 				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
// 			});
// 			await newWallet?.save();
// 			if (usecase?.[0]?.autoFund === "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available:
// 							Number(walletId?.available) +
// 							Number(Number(amount) - Number(dataRes?.fees / 100)),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		console.log({
// 			msg: `Your wallet funding ${
// 				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
// 			}`,
// 			data: newWallet ? newWallet : dataRes,
// 			status: dataRes?.gateway_response
// 				? dataRes?.gateway_response
// 				: dataRes?.status,
// 		});

// 		if (dataRes?.status === "open_url")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"Your request could not be processed",
// 				"status"
// 			);
// 		let dd = {
// 			data: dataRes,
// 			user: req?.user?._id,
// 			amount,
// 			statusText: dataRes?.status,
// 			type: "card",
// 			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
// 			provider: "paystack",
// 		};
// 		var pender = new PendingHistoryModel(
// 			dataRes?.status === "success" ? { ...dd, wallet: newWallet?._id } : dd
// 		);

// 		await pender?.save();

// 		res.json({
// 			msg: `Your wallet funding ${
// 				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
// 			}`,
// 			data: newWallet ? newWallet : dataRes,
// 			status: dataRes?.gateway_response
// 				? dataRes?.gateway_response
// 				: dataRes?.status,
// 		});
// 	} catch (error) {
// 		if (newWallet) {
// 			await WalletHistory.findByIdAndDelete(newWallet?._id);
// 			if (usecase?.[0]?.autoFund !== "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available: Number(walletId?.available) - Number(amount),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		if (pender) await PendingHistoryModel.findByIdAndDelete(pender?._id);
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

// export const updateWalletFunding = async (req, res) => {
// 	try {
// 		var usecase = await UseCaseModel.find();

// 		if (usecase?.[0]?.fundWallet !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWallet"
// 			);

// 		if (usecase?.[0]?.fundWalletPaystack !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWalletPaystack"
// 			);

// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		if (req?.userDomain === "test")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service not available for test channel",
// 				"domain"
// 			);

// var tokenBiller = await BillerModel.findOne({
// 	billerId: { $regex: "paystack", $options: "i" },
// }),
// billerKey = tokenBiller?.apiKey || process.env?.PAYSTACK_KEY

// 		if (!billerKey)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"paystack"
// 			);

// 		let { reference, pin, otp, phone, birthday, status } = req.body;

// 		let typeArr = ["send_birthday", "send_phone", "send_otp", "send_pin"];

// 		if (!typeArr?.includes(status))
// 			return ErrorResponse(res, 400, null, null, [
// 				{
// 					msg: "Validation status not valid",
// 					param: "status",
// 					suggestions: typeArr,
// 				},
// 			]);

// 		let data = { reference },
// 			typeParam = "submit_birthday";

// 		if (status === typeArr[0]) {
// 			data = { ...data, birthday: moment(birthday).add(1, "h").toISOString() };
// 			typeParam = "submit_birthday";
// 		} else if (status === typeArr[1]) {
// 			data = { ...data, phone };
// 			typeParam = "submit_phone";
// 		} else if (status === typeArr[2]) {
// 			data = { ...data, otp };
// 			typeParam = "submit_otp";
// 		} else if (status === typeArr[3]) {
// 			data = { ...data, pin };
// 			typeParam = "submit_pin";
// 		}
// 		let dataRes;
// 		try {
// 			var res3 = await axios.post(
// 				`/charge/${typeParam}`,
// 				{ ...data },
// 				{
// 					baseURL: "https://api.paystack.co",
// 					headers: { Authorization: `Bearer ${billerKey}` },
// 				}
// 			);
// 			dataRes = { ...res3?.data?.data };
// 		} catch (error) {
// 			console.log({ error: error.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.data?.message
// 					? error?.response?.data?.data?.message
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message
// 			);
// 		}

// 		if (dataRes?.status === "success") {
// 			var walletId = await WalletModel.findOne({ user: req?.user?._id });
// 			console.log({ walletId });
// 			try {
// 				var wallet_item_id = await getSerialNo(
// 					res,
// 					WalletHistory,
// 					`WH|W`,
// 					{
// 						user: req?.user?._id,
// 						title: "wallet",
// 					}
// 				);
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}
// 			var newWallet = new WalletHistory({
// 				user: req?.user?._id,
// 				prevBalance: Number(walletId?.available),
// 				balance:
// 					Number(walletId?.available) +
// 					Number(Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)),
// 				type: "credit",
// 				title: "wallet",
// 				usage: "wallet",
// 				description: "User funded wallet through card payment(paystack)",
// 				data: dataRes,
// 				amount: Number(
// 					Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)
// 				),
// 				item_id: wallet_item_id,
// 				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
// 				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
// 			});
// 			await newWallet?.save();
// 			if (usecase?.[0]?.autoFund === "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available:
// 							Number(walletId?.available) +
// 							Number(
// 								Number(dataRes?.amount / 100) - Number(dataRes?.fees / 100)
// 							),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		let dd = {
// 			data: dataRes,
// 			statusText: dataRes?.status,
// 			type: "card",
// 			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
// 			provider: "paystack",
// 		};
// 		await PendingHistoryModel.findOneAndUpdate(
// 			{ "data.reference": reference, "user": req?.user?._id },
// 			dataRes?.status === "success" ? { ...dd, wallet: newWallet?._id } : dd,
// 			{ new: true }
// 		);
// 		console.log({
// 			msg: `Your wallet funding ${
// 				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
// 			}`,
// 			data: newWallet ? newWallet : dataRes,
// 			status: dataRes?.gateway_response
// 				? dataRes?.gateway_response
// 				: dataRes?.status,
// 		});

// 		res.json({
// 			msg: `Your wallet funding ${
// 				dataRes?.gateway_response ? dataRes?.gateway_response : dataRes?.status
// 			}`,
// 			data: newWallet ? newWallet : dataRes,
// 			status: dataRes?.gateway_response
// 				? dataRes?.gateway_response
// 				: dataRes?.status,
// 		});
// 	} catch (error) {
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

export const giveBonus = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, description, title, category } = req?.body,
			completedUser = [],
			users = [];

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);
		console.log({ body: req?.body });
		if (user) {
			let checkId = isValidObjectId(user);

			if (!checkId) return ErrorResponse(res, 404, "User not found", "user");
			let findUser = await UserModel.findById(user);
			if (!findUser) return ErrorResponse(res, 404, "User not found");
			users = [findUser];
		} else if (category) {
			let CategoryArr = [
				"all",
				"admins",
				"non-admins",
				"superadmin",
				"manager",
				"accountant",
				"developer",
				"reseller",
				"topuser",
				"user",
				"marketer",
				"standalone",
				"customer-care",
			];

			if (!CategoryArr?.includes(category))
				return ErrorResponse(res, 404, "Invalid user category", null, [
					{
						msg: "Invalid user category",
						param: "category",
						suggestions: CategoryArr,
					},
				]);
			users = await UserModel.find(
				category === "all"
					? {}
					: category === "admins"
					? { isAdmin: true }
					: category === "non-admins"
					? { isAdmin: false }
					: { privilege: category }
			);
		} else users = await UserModel.find();

		for (let i = 0; i < users.length; i++) {
			var findWallet = await WalletModel.findOne({ user: users?.[i]?._id });

			try {
				let today = moment(moment().subtract(2, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|B`, {
					user: users?.[i]?._id,
					title: "bonus",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newWallet = new WalletHistory({
				user: users?.[i]?._id,
				prevBalance:
					req?.userDomain === "test"
						? findWallet?.test_bonus
						: findWallet?.bonus,
				balance:
					req?.userDomain === "test"
						? findWallet?.test_bonus
						: findWallet?.bonus + Number(amount),
				type: "credit",
				title: "bonus",
				usage: title ? title : "bonus",
				description: description ? description : `Admin bonus to users`,
				amount,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				deviceProperties: req?.deviceInfo,
				channel: req?.userAuth,
			});
			await newWallet?.save();
			let update =
				req?.userDomain === "test"
					? { test_bonus: findWallet?.test_bonus + Number(amount) }
					: { bonus: findWallet?.bonus + Number(amount) };
			await WalletModel.findOneAndUpdate({ user: users?.[i]?._id }, update);

			completedUser?.push({
				user: users?.[i]?._id?.toString(),
				history: newWallet?._id,
			});
		}

		let newBonus = new BonusModel({
			title,
			amount,
			recipients: users,
			description,
			user: req?.user?._id,
			deviceProperties: req?.deviceInfo,
			category: user ? "single" : category ? category : "all",
			domain: req?.userDomain,
		});
		await newBonus.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} bonus given to ${
				user ? "single user" : category ? category : "all users"
			}`,
			reference: newBonus?._id,
			IdPath: "Bonus",
			deviceProperties: req?.deviceInfo,
			isAdmin: true,
		});

		await newActivity?.save();

		res.json({
			msg: `NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} bonus given successfully`,
			data: newBonus,
		});
	} catch (error) {
		if (completedUser?.length > 0) {
			for (let i = 0; i < completedUser.length; i++) {
				var findWallet = await WalletModel.findOne({
					user: completedUser?.[i]?.user,
				});

				await WalletHistory.findOneAndDelete({
					user: completedUser?.[i]?.user,
					_id: completedUser?.[i]?.history,
				});
				let update =
					req?.userDomain === "test"
						? { test_bonus: findWallet?.test_bonus - Number(amount) }
						: { bonus: findWallet?.bonus - Number(amount) };
				await WalletModel.findOneAndUpdate(
					{ user: completedUser?.[i]?.user },
					update
				);
			}
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const debitBonus = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, description, title, category } = req?.body,
			completedUser = [],
			users = [];

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);
		console.log({ body: req?.body });
		if (user) {
			let checkId = isValidObjectId(user);

			if (!checkId) return ErrorResponse(res, 404, "User not found", "user");
			let findUser = await UserModel.findById(user);
			if (!findUser) return ErrorResponse(res, 404, "User not found");
			users = [findUser];
		} else if (category) {
			let CategoryArr = [
				"all",
				"admins",
				"non-admins",
				"superadmin",
				"manager",
				"accountant",
				"developer",
				"reseller",
				"topuser",
				"user",
				"marketer",
				"standalone",
				"customer-care",
			];

			if (!CategoryArr?.includes(category))
				return ErrorResponse(res, 404, "Invalid user category", null, [
					{
						msg: "Invalid user category",
						param: "category",
						suggestions: CategoryArr,
					},
				]);
			users = await UserModel.find(
				category === "all"
					? {}
					: category === "admins"
					? { isAdmin: true }
					: category === "non-admins"
					? { isAdmin: false }
					: { privilege: category }
			);
		} else users = await UserModel.find();

		for (let i = 0; i < users.length; i++) {
			var findWallet = await WalletModel.findOne({ user: users?.[i]?._id });

			try {
				let today = moment(moment().subtract(2, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|B`, {
					user: users?.[i]?._id,
					title: "bonus",
					createdAt: {
						$gte: date,
					},
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newWallet = new WalletHistory({
				user: users?.[i]?._id,
				prevBalance:
					req?.userDomain === "test"
						? findWallet?.test_bonus
						: findWallet?.bonus,
				balance:
					req?.userDomain === "test"
						? findWallet?.test_bonus
						: findWallet?.bonus - Number(amount),
				type: "debit",
				title: "bonus",
				usage: title || "bonus",
				description: description || `Admin debit bonus to users`,
				amount,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				deviceProperties: req?.deviceInfo,
				channel: req?.userAuth,
			});
			await newWallet?.save();
			let update =
				req?.userDomain === "test"
					? { test_bonus: findWallet?.test_bonus - Number(amount) }
					: { bonus: findWallet?.bonus - Number(amount) };
			await WalletModel.findOneAndUpdate({ user: users?.[i]?._id }, update);

			completedUser?.push({
				user: users?.[i]?._id?.toString(),
				history: newWallet?._id,
			});
		}

		let newBonus = new BonusModel({
			title,
			amount,
			recipients: users,
			description,
			user: req?.user?._id,
			deviceProperties: req?.deviceInfo,
			category: user ? "single" : category ? category : "all",
			domain: req?.userDomain,
			type: "debit",
		});
		await newBonus.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} bonus debited to ${
				user ? "single user" : category ? category : "all users"
			}`,
			reference: newBonus?._id,
			IdPath: "Bonus",
			deviceProperties: req?.deviceInfo,
			isAdmin: true,
		});

		await newActivity?.save();

		res.json({
			msg: `NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} bonus debited successfully`,
			data: newBonus,
		});
	} catch (error) {
		if (completedUser?.length > 0) {
			for (let i = 0; i < completedUser.length; i++) {
				var findWallet = await WalletModel.findOne({
					user: completedUser?.[i]?.user,
				});

				await WalletHistory.findOneAndDelete({
					user: completedUser?.[i]?.user,
					_id: completedUser?.[i]?.history,
				});
				let update =
					req?.userDomain === "test"
						? { test_bonus: findWallet?.test_bonus + Number(amount) }
						: { bonus: findWallet?.bonus + Number(amount) };
				await WalletModel.findOneAndUpdate(
					{ user: completedUser?.[i]?.user },
					update
				);
			}
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const moveReferral = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find();

		// if (usecase?.[0]?.fundWallet !== "enable")
		// 	return ErrorResponse(
		// 		res,
		// 		400,
		// 		"This service is currently not available, please try again later",
		// 		"fundWallet"
		// 	);
		var findWallet = await WalletModel.findOne({ user: req?.user?._id }),
			{ amount } = req?.body,
			mainAmount = Number(amount) || Number(findWallet?.referral);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		if (Number(mainAmount) <= 0)
			return ErrorResponse(
				res,
				400,
				"You do not have sufficient referral bonus available"
			);

		if (amount)
			if (Number(amount) > Number(findWallet?.referral))
				return ErrorResponse(
					res,
					400,
					"You do not have sufficient referral bonus available"
				);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|R`, {
				user: req?.user?._id,
				title: "referral",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet = new WalletHistory({
			user: req?.user?._id,
			prevBalance: findWallet?.referral,
			balance: findWallet?.referral - mainAmount,
			type: "debit",
			title: "referral",
			usage: "referral",
			description: "Moved Referral Bonus to Main Wallet",
			deviceProperties: req?.deviceInfo,
			amount: mainAmount,
			item_id: wallet_item_id,
			channel: req?.userAuth,
		});
		await newWallet?.save();

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id2 = await getSerialNo(res, WalletHistory, `WH|W`, {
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

		var newWallet2 = new WalletHistory({
			user: req?.user?._id,
			prevBalance: findWallet?.available,
			balance: findWallet?.available + Number(mainAmount),
			type: "credit",
			title: "wallet",
			usage: "fund",
			description: "Moved Referral Bonus to Main Wallet",
			amount: mainAmount,
			deviceProperties: req?.deviceInfo,
			item_id: wallet_item_id2,
			channel: req?.userAuth,
		});
		await newWallet2?.save();

		await WalletModel.findOneAndUpdate(
			{ user: req?.user?._id },
			{
				// available: findWallet?.available + Number(mainAmount),
				// referral: findWallet?.referral - Number(mainAmount)
				$inc: { available: Number(mainAmount), referral: -Number(mainAmount) },
			}
		);

		res.json({ msg: "Referral bonus moved successfully" });
	} catch (error) {
		if (newWallet) await WalletHistory.findByIdAndDelete(newWallet?._id);
		if (newWallet2) {
			await WalletHistory.findByIdAndDelete(newWallet2?._id);
			await WalletModel.findOneAndUpdate(
				{ user: req?.user?._id },
				{
					// available: findWallet?.available - Number(mainAmount)
					$inc: { available: -Number(mainAmount) },
					referral: findWallet?.referral,
				}
			);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

// export const fundWalletFlutterwave = async (req, res) => {
// 	try {
// 		var usecase = await UseCaseModel.find();

// 		if (usecase?.[0]?.fundWallet !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWallet"
// 			);

// 		if (usecase?.[0]?.fundWalletFlutterwave !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWalletFlutterwave"
// 			);

//var tokenBiller = await BillerModel.findOne({
// 	billerId: { $regex: "flutterwave", $options: "i" },
// }),
// billerKey = tokenBiller?.apiKey || process.env?.FLUTTERWAVE_SECRET_KEY,
// billerApi = tokenBiller?.secondApiKey || process.env?.FLUTTERWAVE_PUBLIC_KEY

// 		if (!billerKey)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"flutterwave"
// 			);

// 		if (req?.userDomain === "test")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service not available for test channel",
// 				"domain"
// 			);

// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		var { payment_data, amount } = req.body,
// 			errArr = [];

// 		if (Number(amount) <= 0)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"Invalid amount, kindly double check",
// 				"amount"
// 			);

// 		if (usecase?.[0]?.cardFundingMini > Number(amount))
// 			return ErrorResponse(
// 				res,
// 				400,
// 				`Minimum amount that can be initiated is NGN ${numberWithCommas(
// 					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
// 				)}`,
// 				"cardFundingMini"
// 			);
// 		if (usecase?.[0]?.cardFundingMax < Number(amount))
// 			return ErrorResponse(
// 				res,
// 				400,
// 				`Maximum amount that can be initiated is NGN ${numberWithCommas(
// 					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
// 				)}`,
// 				"cardFundingMax"
// 			);

// 		let dataRes = {},
// 			reference = `REF-${getUniquePasscode(10)}-${amount}-${Date.now()}`;

// 		const flw = new Flutterwave(
// 			billerApi,
// 			billerKey
// 		);

// 		try {
// 			let data = {
// 				email: req?.user?.email,
// 				amount: Number(amount),
// 				tx_ref: reference,
// 				fullname: `${req?.user?.firstName} ${req?.user?.lastName}`,
// 				currency: "NGN",
// 				enckey: process.env.FLUTTERWAVE_ENCRYPTION_KEY,
// 			};

// 			if (!payment_data?.card_number)
// 				errArr?.push({ msg: "Card number required", param: "card_number" });
// 			if (!payment_data?.card_cvv)
// 				errArr?.push({ msg: "Card CVV required", param: "card_cvv" });
// 			if (!payment_data?.card_pin)
// 				errArr?.push({ msg: "Card Pin required", param: "card_pin" });
// 			if (!payment_data?.card_expiry)
// 				errArr?.push({
// 					msg: "Card expiry required",
// 					param: "card_expiry",
// 				});

// 			if (errArr?.length > 0)
// 				return ErrorResponse(res, 400, null, null, errArr);

// 			data = {
// 				...data,
// 				card_number: payment_data?.card_number?.split(" ")?.join(""),
// 				cvv: payment_data?.card_cvv,
// 				expiry_year: `${moment()
// 					.format("YYYY")
// 					?.slice(0, 2)}${payment_data?.card_expiry?.split("/")[1]?.trim()}`,
// 				expiry_month: payment_data?.card_expiry?.split("/")[0]?.trim(),
// 				authorization: {
// 					mode: "pin",
// 					pin: payment_data?.card_pin,
// 				},
// 			};

// 			var res3 = await flw.Charge.card(data);

// 			if (res3?.status !== "success")
// 				return ErrorResponse(res, 400, res3?.message, "flutterwave");

// 			dataRes = await { ...res3?.data };
// 		} catch (error) {
// 			console.log({ error: error.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.data?.message
// 					? error?.response?.data?.data?.message
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message,
// 				"flutterwave"
// 			);
// 		}

// 		if (!res3?.data)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"Your request could not be processed at this moment, please try again later",
// 				"flutterwave"
// 			);

// 		if (res3?.meta?.authorization?.mode === "redirect")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"Your request could not be processed at this moment, please try again later",
// 				"flutterwave"
// 			);

// 		if (res3?.data) {
// 			try {
// 				const transactionId = dataRes?.id;
// 				var res1 = await flw.Transaction.verify({ id: transactionId?.toString(), });
// 			} catch (error) {
// 				console.log({ error: error.response?.data });
// 				return ErrorResponse(
// 					res,
// 					400,
// 					error?.response?.data?.message
// 						? error?.response?.data?.message
// 						: error?.message
// 				);
// 			}
// 		}

// 		if (res1 && res1?.data?.status === "successful") {
// 			let checkCard = await CardModel.findOne({
// 				card_number: payment_data?.card_number,
// 				user: req?.user?._id,
// 			});

// 			if (!checkCard) {
// 				try {
// 					var resBrand = await axios.get(
// 						`/decision/bin/${payment_data?.card_number
// 							?.split(" ")
// 							?.join("")
// 							?.slice(0, 6)}`,
// 						{
// 							baseURL: "https://api.paystack.co",
// 							headers: {
// 								Authorization: `Bearer ${
// 									process.env?.TEMP_PAYSTACK_KEY
// 										? process.env?.TEMP_PAYSTACK_KEY
// 										: process.env?.PAYSTACK_KEY
// 								}`,
// 							},
// 						}
// 					);
// 					// console.log({ res1: res1?.data });
// 				} catch (error) {
// 					console.log({ error: error.response?.data });
// 					return ErrorResponse(
// 						res,
// 						400,
// 						error?.response?.data?.message
// 							? error?.response?.data?.message
// 							: error?.message
// 					);
// 				}

// 				let newCard = new CardModel({
// 					card_number: payment_data?.card_number,
// 					card_cvv: payment_data?.card_cvv,
// 					card_expiry: payment_data?.card_expiry,
// 					user: req?.user?._id,
// 					brand: resBrand?.data?.data?.brand,
// 					bank: resBrand?.data?.data?.bank,
// 				});

// 				await newCard?.save();
// 			}
// 		}

// 		if (res1 && res1?.data?.status === "successful") {
// 			var walletId = await WalletModel.findOne({ user: req?.user?._id });

// 			try {
// 				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
// 					user: req?.user?._id,
// 					title: "wallet",
// 				});
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}

// 			var newWallet = new WalletHistory({
// 				user: req?.user?._id,
// 				prevBalance: walletId?.available,
// 				balance:
// 					walletId?.available +
// 					Number(res1?.data?.amount_settled),
// 				type: "credit",
// 				title: "wallet",
// 				usage: "wallet",
// 				description: `User funded wallet through card payment(flutterwave)`,
// 				data: res1?.data,
// 				amount: Number(res1?.data?.amount_settled),
// 				item_id: wallet_item_id,
// 				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
// 				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
// 			});
// 			await newWallet?.save();
// 			if (usecase?.[0]?.autoFund === "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available:
// 							Number(walletId?.available) +
// 							Number(res1?.data?.amount_settled),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		console.log({
// 			msg: `Your wallet funding ${res3?.data?.processor_response}`,
// 			data: newWallet
// 				? null
// 				: {
// 						reference: dataRes?.flw_ref,
// 						status: res3?.meta?.authorization?.mode,
// 						authorization: res3?.meta?.authorization,
// 				  },
// 			status: res3?.meta?.authorization?.mode,
// 		});

// 		let dd = {
// 			data: dataRes,
// 			user: req?.user?._id,
// 			amount: Number(res1?.data?.amount_settled),
// 			statusText: dataRes?.status,
// 			type: dataRes?.payment_type,
// 			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
// 			provider: "flutterwave",
// 		};
// 		var pender = new PendingHistoryModel(
// 			dataRes?.status === "successful" ? { ...dd, wallet: newWallet?._id } : dd
// 		);

// 		await pender?.save();

// 		res.json({
// 			msg: `Your wallet funding ${res3?.data?.processor_response}`,
// 			data: newWallet
// 				? newWallet
// 				: {
// 						reference: dataRes?.flw_ref,
// 						status: res3?.meta?.authorization?.mode,
// 						authorization: res3?.meta?.authorization,
// 				  },
// 			status: res3?.meta?.authorization?.mode,
// 		});
// 	} catch (error) {
// 		if (newWallet) {
// 			await WalletHistory.findByIdAndDelete(newWallet?._id);
// 			if (usecase?.[0]?.autoFund !== "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available: Number(walletId?.available) - Number(amount),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		if (pender) await PendingHistoryModel.findByIdAndDelete(pender?._id);
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

// export const updateWalletFundingFlutterwave = async (req, res) => {
// 	try {
// 		var usecase = await UseCaseModel.find();

// 		if (usecase?.[0]?.fundWallet !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWallet"
// 			);
// 		if (usecase?.[0]?.fundWalletFlutterwave !== "enable")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"fundWalletFlutterwave"
// 			);

// 		if (req?.userDomain === "test")
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service not available for test channel",
// 				"domain"
// 			);

// var tokenBiller = await BillerModel.findOne({
// 					billerId: { $regex: "flutterwave", $options: "i" },
// 				}),
// 				billerKey = tokenBiller?.apiKey || process.env?.FLUTTERWAVE_SECRET_KEY,
// 				billerApi = tokenBiller?.secondApiKey || process.env?.FLUTTERWAVE_PUBLIC_KEY

// 		if (!billerKey)
// 			return ErrorResponse(
// 				res,
// 				400,
// 				"This service is currently not available, please try again later",
// 				"flutterwave"
// 			);

// 		let errors = validationResult(req);
// 		if (!errors.isEmpty())
// 			return res.status(400).json({
// 				error: errors.array(),
// 			});

// 		let { reference, pin, otp, status } = req.body;

// 		let typeArr = ["otp", "pin"];

// 		if (!typeArr?.includes(status))
// 			return ErrorResponse(res, 400, null, null, [
// 				{
// 					msg: "Validation status not valid",
// 					param: "status",
// 					suggestions: typeArr,
// 				},
// 			]);

// 		let data = { flw_ref: reference };

// 		const flw = new Flutterwave(
// 			billerApi,
// 			billerKey
// 		);

// 		if (status === typeArr[1]) {
// 			data = { ...data, pin };
// 		} else if (status === typeArr[0]) {
// 			data = { ...data, otp };
// 		}
// 		let dataRes;
// 		try {
// 			var res3 = await flw.Charge.validate({
// 				...data,
// 			});

// 			console.log({ res3 });
// 			dataRes = { ...res3?.data };
// 		} catch (error) {
// 			console.log({ error: error.response?.data }, "two");
// 			return ErrorResponse(
// 				res,
// 				400,
// 				error?.response?.data?.data?.message
// 					? error?.response?.data?.data?.message
// 					: error?.response?.data?.message
// 					? error?.response?.data?.message
// 					: error?.message,
// 				"flutterwave"
// 			);
// 		}

// 		if (dataRes?.status === "successful") {
// 			var walletId = await WalletModel.findOne({ user: req?.user?._id });

// 			try {
// 				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
// 					user: req?.user?._id,
// 					title: "wallet",
// 				});
// 			} catch (error) {
// 				console.log({ error: error.message });
// 				return ErrorResponse(res, 400, error.message);
// 			}
// 			var newWallet = new WalletHistory({
// 				user: req?.user?._id,
// 				prevBalance: Number(walletId?.available),
// 				balance:
// 					Number(walletId?.available) +
// 					Number(Number(dataRes?.amount) - Number(dataRes?.app_fee)),
// 				type: "credit",
// 				title: "wallet",
// 				usage: "wallet",
// 				description: "User funded wallet through card payment(flutterwave)",
// 				data: dataRes,
// 				amount: Number(Number(dataRes?.amount) - Number(dataRes?.app_fee)),
// 				item_id: wallet_item_id,
// 				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
// 				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
// 			});
// 			await newWallet?.save();
// 			if (usecase?.[0]?.autoFund === "enable") {
// 				await WalletModel.findOneAndUpdate(
// 					{ user: req?.user?._id },
// 					{
// 						available:
// 							Number(walletId?.available) +
// 							Number(Number(dataRes?.amount) - Number(dataRes?.app_fee)),
// 					},
// 					{ new: true }
// 				);
// 			}
// 		}
// 		let dd = {
// 			provider: "flutterwave",
// 			data: dataRes,
// 			statusText: dataRes?.status,
// 			type: "card",
// 			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
// 		};
// 		await PendingHistoryModel.findOneAndUpdate(
// 			{ "data.flw_ref": reference, "user": req?.user?._id },
// 			dataRes?.status === "successful" ? { ...dd, wallet: newWallet?._id } : dd,
// 			{ new: true }
// 		);

// 		let sende = {
// 			msg: `Your wallet funding: ${res3?.data?.processor_response}`,
// 			data: newWallet
// 				? newWallet
// 				: {
// 						reference: dataRes?.flw_ref,
// 						status: res3?.meta?.authorization?.mode
// 							? res3?.meta?.authorization?.mode
// 							: dataRes?.status,
// 				  },
// 			status: res3?.meta?.authorization?.mode
// 				? res3?.meta?.authorization?.mode
// 				: dataRes?.status,
// 		};

// 		res.json({
// 			...sende,
// 		});
// 	} catch (error) {
// 		console.log(error.message);
// 		return res.status(500).json({
// 			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
// 		});
// 	}
// };

export const fundWalletFlutterwave = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.fundWallet !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWallet"
			);

		if (usecase?.[0]?.fundWalletFlutterwave !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWalletFlutterwave"
			);

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "flutterwave", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.flutterwaveSecretKey ||
				process.env?.FLUTTERWAVE_SECRET_KEY,
			billerApi =
				tokenBiller?.secondApiKey ||
				envAlt?.flutterwavePublicKey ||
				process.env?.FLUTTERWAVE_PUBLIC_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"flutterwave"
			);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var { flw_ref, amount, transaction_id } = req.body;
		console.log({ flutter: req?.body });

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (usecase?.[0]?.cardFundingMini > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
				)}`,
				"cardFundingMini"
			);
		if (usecase?.[0]?.cardFundingMax < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
				)}`,
				"cardFundingMax"
			);

		const flw = new Flutterwave(billerApi, billerKey);

		try {
			const transactionId = transaction_id;
			var res1 = await flw.Transaction.verify({
				id: transactionId?.toString(),
			});
		} catch (error) {
			console.log({ error: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message
			);
		}

		if (!res1 || res1?.data?.status !== "successful")
			return ErrorResponse(
				res,
				400,
				res1?.data?.processor_response
					? res1?.data?.processor_response
					: `Your request could not be completed at this moment, please check back later`,
				"status"
			);

		let findTransaction = await WalletHistory.findOne({
			"data.flw_ref": flw_ref,
		});

		if (findTransaction)
			return ErrorResponse(
				res,
				400,
				`Possible duplicate transaction, please check back later`,
				"flw_ref"
			);

		if (res1 && res1?.data?.status === "successful") {
			var walletId = await WalletModel.findOne({ user: req?.user?._id });

			try {
				let today = moment(moment().subtract(24, "hours"));
				let date = today.toISOString();
				var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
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

			var newWallet = new WalletHistory({
				user: req?.user?._id,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(res1?.data?.amount_settled),
				type: "credit",
				title: "wallet",
				deviceProperties: req?.deviceInfo,
				usage: "wallet",
				description: `User funded wallet through card payment(flutterwave)`,
				data: res1?.data,
				amount: Number(res1?.data?.amount_settled),
				item_id: res1?.data?.tx_ref?.includes(`WH|W`)
					? res1?.data?.tx_ref
					: wallet_item_id,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText: usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{
						// available:
						// 	Number(walletId?.available) + Number(res1?.data?.amount_settled)
						$inc: { available: Number(res1?.data?.amount_settled) },
					},
					{ new: true }
				);
			}
			await referralSystem(
				req,
				res,
				usecase,
				res1?.data?.amount_settled,
				"flutterwave",
				"wallet"
			);
		}
		console.log({
			msg: `Your wallet funding ${res1?.data?.processor_response}`,
			data: newWallet,
			status: res1?.data?.status,
		});

		let dd = {
			data: res1?.data,
			user: req?.user?._id,
			amount: Number(res1?.data?.amount_settled),
			statusText: res1?.data?.status,
			type: res1?.data?.payment_type,
			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
			provider: "flutterwave",
		};
		var pender = new PendingHistoryModel(
			res1?.data?.status === "successful"
				? { ...dd, wallet: newWallet?._id }
				: dd
		);

		await pender?.save();

		res.json({
			msg: `Your wallet funding ${res1?.data?.processor_response}`,
			data: newWallet,
			status: res1?.data?.status,
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			if (usecase?.[0]?.autoFund !== "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{
						// available:
						// 	Number(walletId?.available) - Number(res1?.data?.amount_settled)
						$inc: { available: -Number(res1?.data?.amount_settled) },
					},
					{ new: true }
				);
			}
		}
		if (pender) await PendingHistoryModel.findByIdAndDelete(pender?._id);
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateTransactionReference = async (req, res) => {
	try {
		let usecase = await UseCaseModel.find(),
			{ amount } = req?.query;

		if (usecase?.[0]?.cardFundingMini > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
				)}`,
				"cardFundingMini"
			);

		if (usecase?.[0]?.cardFundingMax < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
				)}`,
				"cardFundingMax"
			);
		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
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

		res.json({
			msg: "Transaction reference generated successfully",
			data: wallet_item_id,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletProviderStat = async (req, res) => {
	try {
		let { year } = req?.query;

		if (!year) year = moment().format("YYYY");

		let nFind = [
				{
					$group: {
						_id: {
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			nFindDaily = [
				{
					$group: {
						_id: {
							day: {
								$dayOfYear: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			nFindWeekly = [
				{
					$group: {
						_id: {
							week: { $week: { date: "$createdAt", timezone: "Africa/Lagos" } },
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "monnify",
				},
			},
			mFindPaystack = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "paystack",
				},
			},
			mFindFlutterwave = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "flutterwave",
				},
			},
			mFindBudpay = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "budpay",
				},
			},
			mFindPayvessel = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "payvessel",
				},
			},
			mFindPalmpay = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "palmpay",
				},
			},
			mFindBillstack = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "billstack",
				},
			},
			mFindManual = {
				$match: {
					domain: "live",
					action: "approved",
					provider: "manual",
				},
			},
			find1F = [mFindFlutterwave, ...nFind],
			find2F = [mFindFlutterwave, ...nFindDaily],
			find3F = [mFindFlutterwave, ...nFindWeekly],
			find1M = [mFind, ...nFind],
			find2M = [mFind, ...nFindDaily],
			find3M = [mFind, ...nFindWeekly],
			find1P = [mFindPaystack, ...nFind],
			find2P = [mFindPaystack, ...nFindDaily],
			find3P = [mFindPaystack, ...nFindWeekly],
			find1B = [mFindBudpay, ...nFind],
			find2B = [mFindBudpay, ...nFindDaily],
			find3B = [mFindBudpay, ...nFindWeekly],
			find1Pv = [mFindPayvessel, ...nFind],
			find2Pv = [mFindPayvessel, ...nFindDaily],
			find3Pv = [mFindPayvessel, ...nFindWeekly],
			find1Pp = [mFindPalmpay, ...nFind],
			find2Pp = [mFindPalmpay, ...nFindDaily],
			find3Pp = [mFindPalmpay, ...nFindWeekly],
			find1Bs = [mFindBillstack, ...nFind],
			find2Bs = [mFindBillstack, ...nFindDaily],
			find3Bs = [mFindBillstack, ...nFindWeekly],
			find1I = [mFindManual, ...nFind],
			find2I = [mFindManual, ...nFindDaily],
			find3I = [mFindManual, ...nFindWeekly];

		let dash1Flutter = await PendingHistoryModel.aggregate(find1F),
			dash2Flutter = await PendingHistoryModel.aggregate(find2F),
			dash3Flutter = await PendingHistoryModel.aggregate(find3F),
			dash1Monnify = await PendingHistoryModel.aggregate(find1M),
			dash2Monnify = await PendingHistoryModel.aggregate(find2M),
			dash3Monnify = await PendingHistoryModel.aggregate(find3M),
			dash1Paystack = await PendingHistoryModel.aggregate(find1P),
			dash2Paystack = await PendingHistoryModel.aggregate(find2P),
			dash3Paystack = await PendingHistoryModel.aggregate(find3P),
			dash1Budpay = await PendingHistoryModel.aggregate(find1B),
			dash2Budpay = await PendingHistoryModel.aggregate(find2B),
			dash3Budpay = await PendingHistoryModel.aggregate(find3B),
			dash1Payvessel = await PendingHistoryModel.aggregate(find1Pv),
			dash2Payvessel = await PendingHistoryModel.aggregate(find2Pv),
			dash3Payvessel = await PendingHistoryModel.aggregate(find3Pv),
			dash1Palmpay = await PendingHistoryModel.aggregate(find1Pp),
			dash2Palmpay = await PendingHistoryModel.aggregate(find2Pp),
			dash3Palmpay = await PendingHistoryModel.aggregate(find3Pp),
			dash1Billstack = await PendingHistoryModel.aggregate(find1Bs),
			dash2Billstack = await PendingHistoryModel.aggregate(find2Bs),
			dash3Billstack = await PendingHistoryModel.aggregate(find3Bs),
			dash1Manual = await PendingHistoryModel.aggregate(find1I),
			dash2Manual = await PendingHistoryModel.aggregate(find2I),
			dash3Manual = await PendingHistoryModel.aggregate(find3I);

		let daily = [],
			weekly = [],
			monthly = [];

		for (let m = 1; m < 13; m++) {
			let findFlutterMonthly = dash1Flutter?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findMonnifyMonthly = dash1Monnify?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPaystackMonthly = dash1Paystack?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBudpayMonthly = dash1Budpay?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPayvesselMonthly = dash1Payvessel?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPalmpayMonthly = dash1Palmpay?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBillstackMonthly = dash1Billstack?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findManualMonthly = dash1Manual?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			monthly?.push({
				month: m,
				monnifyCount: findMonnifyMonthly?.count ? findMonnifyMonthly?.count : 0,
				monnifyTotal: findMonnifyMonthly?.total ? findMonnifyMonthly?.total : 0,
				flutterCount: findFlutterMonthly?.count ? findFlutterMonthly?.count : 0,
				flutterTotal: findFlutterMonthly?.total ? findFlutterMonthly?.total : 0,
				paystackCount: findPaystackMonthly?.count
					? findPaystackMonthly?.count
					: 0,
				paystackTotal: findPaystackMonthly?.total
					? findPaystackMonthly?.total
					: 0,
				budpayCount: findBudpayMonthly?.count ? findBudpayMonthly?.count : 0,
				budpayTotal: findBudpayMonthly?.total ? findBudpayMonthly?.total : 0,
				payvesselCount: findPayvesselMonthly?.count || 0,
				payvesselTotal: findPayvesselMonthly?.total || 0,
				palmpayCount: findPalmpayMonthly?.count || 0,
				palmpayTotal: findPalmpayMonthly?.total || 0,
				billstackCount: findBillstackMonthly?.count || 0,
				billstackTotal: findBillstackMonthly?.total || 0,
				manualCount: findManualMonthly?.count ? findManualMonthly?.count : 0,
				manualTotal: findManualMonthly?.total ? findManualMonthly?.total : 0,
			});
		}
		for (let w = 1; w < 53; w++) {
			let findFlutterWeekly = dash3Flutter?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findMonnifyWeekly = dash3Monnify?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPaystackWeekly = dash3Paystack?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBudpayWeekly = dash3Budpay?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPayvesselWeekly = dash3Payvessel?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPalmpayWeekly = dash3Palmpay?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBillstackWeekly = dash3Billstack?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findManualWeekly = dash3Manual?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			weekly?.push({
				week: w,
				monnifyCount: findMonnifyWeekly?.count ? findMonnifyWeekly?.count : 0,
				monnifyTotal: findMonnifyWeekly?.total ? findMonnifyWeekly?.total : 0,
				flutterCount: findFlutterWeekly?.count ? findFlutterWeekly?.count : 0,
				flutterTotal: findFlutterWeekly?.total ? findFlutterWeekly?.total : 0,
				paystackCount: findPaystackWeekly?.count
					? findPaystackWeekly?.count
					: 0,
				paystackTotal: findPaystackWeekly?.total
					? findPaystackWeekly?.total
					: 0,
				budpayCount: findBudpayWeekly?.count ? findBudpayWeekly?.count : 0,
				budpayTotal: findBudpayWeekly?.total ? findBudpayWeekly?.total : 0,
				payvesselCount: findPayvesselWeekly?.count
					? findPayvesselWeekly?.count
					: 0,
				payvesselTotal: findPayvesselWeekly?.total
					? findPayvesselWeekly?.total
					: 0,
				palmpayCount: findPalmpayWeekly?.count ? findPalmpayWeekly?.count : 0,
				palmpayTotal: findPalmpayWeekly?.total ? findPalmpayWeekly?.total : 0,
				billstackCount: findBillstackWeekly?.count
					? findBillstackWeekly?.count
					: 0,
				billstackTotal: findBillstackWeekly?.total
					? findBillstackWeekly?.total
					: 0,
				manualCount: findManualWeekly?.count ? findManualWeekly?.count : 0,
				manualTotal: findManualWeekly?.total ? findManualWeekly?.total : 0,
			});
		}
		for (let d = 1; d < 367; d++) {
			let findFlutterDaily = dash2Flutter?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findMonnifyDaily = dash2Monnify?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPaystackDaily = dash2Paystack?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBudpayDaily = dash2Budpay?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPayvesselDaily = dash2Payvessel?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findPalmpayDaily = dash2Palmpay?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBillstackDaily = dash2Billstack?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findManualDaily = dash2Manual?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			daily?.push({
				day: d,
				monnifyCount: findMonnifyDaily?.count ? findMonnifyDaily?.count : 0,
				monnifyTotal: findMonnifyDaily?.total ? findMonnifyDaily?.total : 0,
				flutterCount: findFlutterDaily?.count ? findFlutterDaily?.count : 0,
				flutterTotal: findFlutterDaily?.total ? findFlutterDaily?.total : 0,
				paystackCount: findPaystackDaily?.count ? findPaystackDaily?.count : 0,
				paystackTotal: findPaystackDaily?.total ? findPaystackDaily?.total : 0,
				budpayCount: findBudpayDaily?.count ? findBudpayDaily?.count : 0,
				budpayTotal: findBudpayDaily?.total ? findBudpayDaily?.total : 0,
				payvesselCount: findPayvesselDaily?.count
					? findPayvesselDaily?.count
					: 0,
				payvesselTotal: findPayvesselDaily?.total
					? findPayvesselDaily?.total
					: 0,
				palmpayCount: findPalmpayDaily?.count ? findPalmpayDaily?.count : 0,
				palmpayTotal: findPalmpayDaily?.total ? findPalmpayDaily?.total : 0,
				billstackCount: findBillstackDaily?.count
					? findBillstackDaily?.count
					: 0,
				billstackTotal: findBillstackDaily?.total
					? findBillstackDaily?.total
					: 0,
				manualCount: findManualDaily?.count ? findManualDaily?.count : 0,
				manualTotal: findManualDaily?.total ? findManualDaily?.total : 0,
			});
		}

		let main = {
			msg: "Wallet statistics successfully retrieved",
			data: {
				monthly,
				weekly,
				daily,
			},
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const initiateBudpayFunding = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.fundWallet !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWallet"
			);

		if (usecase?.[0]?.fundWalletBudpay !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWalletBudpay"
			);
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var billerKey = envAlt?.budpaySecretKey || process.env?.BUDPAY_SECRET_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"budpay"
			);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var { amount } = req.body;

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (usecase?.[0]?.cardFundingMini > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
				)}`,
				"cardFundingMini"
			);
		if (usecase?.[0]?.cardFundingMax < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
				)}`,
				"cardFundingMax"
			);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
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

		let data = {
			amount: amount?.toString(),
			email: req?.user?.email,
			reference: wallet_item_id,
			first_name: req?.user?.firstName,
			last_name: req?.user?.lastName,
			user_id: req?.user?._id,
			phone: req?.user?.telephone,
		};
		console.log({ datum: data });
		try {
			var resp = await axios.post(
				`https://api.budpay.com/api/v2/transaction/initialize`,
				data,
				{
					headers: {
						Authorization: `Bearer ${billerKey}`,
					},
				}
			);
			console.log({ resp: resp?.data });
		} catch (error) {
			console.log(
				{
					error: error.response?.data,
					data: error?.response?.data?.error?.amount,
				},
				"two"
			);
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.data?.message
					? error?.response?.data?.data?.message
					: error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message
			);
		}
		res.json({
			msg: resp?.data?.message,
			data: resp?.data?.data,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const verifyBudpay = async (req, res) => {
	try {
		try {
			var billerKey = process.env?.BUDPAY_SECRET_KEY;
			var resp = await axios.get(
				`https://api.budpay.ng/api/v2/payments/query/HONOUR|WORLD|19|1234567809876540987654321q2345`,
				{
					headers: {
						Authorization: `Bearer ${billerKey}`,
					},
				}
			);
			console.log({ data: resp?.data });
		} catch (error) {
			console.log({ error: error?.response?.data });
			return res.status(400).json({
				error: [{ msg: error.message, param: "budpay" }],
			});
		}
		res.json({ data: resp?.data });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateBudpayVirtualAccount = async (req, res) => {
	try {
		let { firstName, lastName, email, telephone } = req.user;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id });

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var billerBudKey =
			envAlt?.budpaySecretKey || process?.env?.BUDPAY_SECRET_KEY;

		if (!billerBudKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"budpay"
			);

		if (!wallet?.budpayAccount)
			try {
				let data = {
					last_name: lastName,
					first_name: firstName,
					phone: telephone,
					email,
				};

				var resCheckCustomer = await axios.get(`/customer`, {
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					}),
					existCustomer;

				if (resCheckCustomer?.data?.data?.length > 0) {
					let findAccount = resCheckCustomer?.data?.data?.find(
						it => it?.email?.toLowerCase() === email?.toLowerCase()
					);
					if (findAccount) existCustomer = findAccount;
					else {
						var resCustomer = await axios.post(`/customer`, data, {
							baseURL:
								envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
							headers: {
								Authorization: `Bearer ${billerBudKey}`,
							},
						});
					}
				} else
					var resCustomer = await axios.post(`/customer`, data, {
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					});

				var resBudCheck = await axios.post(
					`/dedicated_virtual_account`,
					{
						customer:
							existCustomer?.customer_code ||
							resCustomer?.data?.data?.customer_code,
						reference: wallet?.wallet_id,
					},
					{
						baseURL:
							envAlt?.budpayApiEndpoint || process?.env?.BUDPAY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${billerBudKey}`,
						},
					}
				);
				console.log({ resBudCheck: resBudCheck?.data?.data, user: req?.user });
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{ budpayAccount: resBudCheck?.data?.data }
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorBudpay: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.message,
					"budpay"
				);
			}

		res.status(201).json({
			status: "Okay",
			msg: wallet?.budpayAccount
				? `Virtual account exist`
				: `Virtual account successfully generated`,
			data: wallet?.budpayAccount || resBudCheck?.data?.data || null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const debitWallet = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, type, pin, remark } = req?.body;

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (process.env.MY_ENV === "production")
			if (req?.user?.email === "ifeoluwabk4ever@gmail.com")
				return ErrorResponse(
					res,
					404,
					"Request could not be completed at the moment, please try again later",
					"request"
				);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			);

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user);
		}

		if (req?.userAuth !== "api") {
			let findWalletIn = await WalletModel.findOne({ user: req?.user?._id });
			if (findWalletIn?.wallet_pin) {
				if (!pin)
					return ErrorResponse(
						res,
						400,
						"Wallet transaction pin required",
						"wallet_pin"
					);
				let isMatch = await bcrypt.compare(pin, findWalletIn?.wallet_pin);
				if (!isMatch)
					return ErrorResponse(res, 400, "Invalid wallet pin", "wallet_pin");
			}
		}

		var usecase = await UseCaseModel.find();

		let timer = usecase?.[0]?.duplicateTransactionTimer || 3;
		let todayInit = moment(moment().subtract(timer, "minutes"));
		let dateInit = todayInit.toISOString();

		let findTransInit = await WalletHistory.find({
			"createdAt": {
				$gte: dateInit,
			},
			"data.type": type,
			"data.user": user,
			"data.amount": amount,
			"type": "debit",
			"case": "manual",
		});

		if (findTransInit?.length > 0) {
			let newTimer = timer * 60,
				initOne = newTimer % 60,
				initTwo = Math.floor(newTimer / 60);
			let newTimer2 = (1 + timer) * 60,
				init2One = newTimer2 % 60,
				init2Two = Math.floor(newTimer2 / 60);

			return ErrorResponse(
				res,
				400,
				`Possible duplicate debit, please try again in ${
					initTwo ? `${initTwo}m` : ``
				}${initOne ? `${initTwo ? ":" : ""}${initOne}s` : ``}-${
					init2Two ? `${init2Two}m` : ``
				}${init2One ? `${init2Two ? ":" : ""}${init2One}s` : ``} time`,
				"timer"
			);
		}

		var findWallet = await WalletModel.findOne(
			type === "wallet" ? { wallet_id: user } : { user: findUser?._id }
		);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
				user: findUser?._id,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let debitWallet =
			req?.userDomain === "test"
				? findWallet?.test_available
				: findWallet?.available;

		var newWallet = new WalletHistory({
			user: findWallet?.user,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(amount),
			type: "debit",
			deviceProperties: req?.deviceInfo,
			description: `Main wallet deduction by the admin${
				remark ? ` :${remark}` : ""
			}`,
			amount,
			case: "manual",
			domain: req?.userDomain,
			channel: req?.userAuth,
			item_id: wallet_item_id,
			data: req?.body,
			authorizer: req?.user?._id,
		});
		await newWallet?.save();

		let update =
			req?.userDomain === "test"
				? { $inc: { test_available: -Number(amount) } }
				: { $inc: { available: -Number(amount) } };
		await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);

		let newNotification = new NotificationModel({
			user: req?.user?._id,
			title: "Manual",
			recipients: [findWallet?.user],
			message: `Wallet debit of NGN ${numberWithCommas(amount)}`,
		});
		await newNotification?.save();

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `manually debited ${findUser?.lastName} ${
				findUser?.firstName
			} wallet with NGN ${numberWithCommas(Number(amount).toFixed(2))}`,
			domain: req?.userDomain,
			reference: newWallet?._id,
			IdPath: "History",
			data: newWallet,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findUser?.lastName} ${
				findUser?.firstName
			} wallet debitted with NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
			data: {
				...newWallet?._doc,
				user: {
					email: findUser?.email,
					lastName: findUser?.lastName,
					firstName: findUser?.firstName,
					telephone: findUser?.telephone,
				},
			},
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			let update =
				req?.userDomain === "test"
					? { $inc: { test_available: -Number(amount) } }
					: { $inc: { available: -Number(amount) } };
			await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const addCommission = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, type } = req?.body,
			usecase = await UseCaseModel.find();

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			);

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user);
		}

		var findWallet = await WalletModel.findOne(
			type === "wallet" ? { wallet_id: user } : { user: findUser?._id }
		);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|C", {
				user: findUser?._id,
				title: "commission",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		var newWallet = new WalletHistory({
			user: findWallet?.user,
			prevBalance:
				req?.userDomain === "test"
					? findWallet?.test_commission
					: findWallet?.commission,
			deviceProperties: req?.deviceInfo,
			balance:
				req?.userDomain === "test"
					? findWallet?.test_commission
					: Number(findWallet?.commission) + Number(amount),
			type: "credit",
			description: "Manual Commission Funding",
			amount,
			case: "manual",
			domain: req?.userDomain,
			channel: req?.userAuth,
			deviceProperties: req?.deviceInfo,
			item_id: wallet_item_id,
			data: req?.body,
			authorizer: req?.user?._id,
			title: "commission",
		});
		await newWallet?.save();

		// let pender = new PendingHistoryModel({
		// 	data: req?.body,
		// 	user: findWallet?.user,
		// 	amount: Number(amount),
		// 	statusText: "successful",
		// 	status: true,
		// 	type: "manual",
		// 	action: "approved",
		// 	wallet: newWallet,
		// 	provider: "manual",
		// 	authorizer: req?.user?._id,
		// });

		// await pender?.save();

		let update =
			req?.userDomain === "test"
				? {
						test_commission:
							Number(findWallet?.test_commission) + Number(amount),
				  }
				: { commission: Number(findWallet?.commission) + Number(amount) };
		await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `manually commissioned ${findUser?.lastName} ${
				findUser?.firstName
			} commission wallet with NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
			domain: req?.userDomain,
			reference: newWallet?._id,
			IdPath: "History",
			data: newWallet,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findUser?.lastName} ${
				findUser?.firstName
			} commission wallet funded with NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
			data: newWallet,
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			let update =
				req?.userDomain === "test"
					? {
							test_commission:
								Number(findWallet?.test_commission) - Number(amount),
					  }
					: { commission: Number(findWallet?.commission) - Number(amount) };
			await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const debitCommission = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		var { amount, user, type } = req?.body;

		let typeArr = ["wallet", "email", "telephone"];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 400, "ID type not", "type", [
				{
					msg: "ID type not valid",
					param: "type",
					suggestions: typeArr,
				},
			]);

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		let findUser;
		if (type !== "wallet") {
			findUser = await UserModel.findOne(
				type === "email" ? { email: user } : { telephone: user }
			);

			if (!findUser) return ErrorResponse(res, 404, "User not found", "user");
		} else {
			let findUse = await WalletModel.findOne({ wallet_id: user });

			if (!findUse)
				return ErrorResponse(res, 404, "User wallet ID not found", "user");

			findUser = await UserModel?.findById(findUse?.user);
		}

		var usecase = await UseCaseModel.find();

		var findWallet = await WalletModel.findOne(
			type === "wallet" ? { wallet_id: user } : { user: findUser?._id }
		);

		try {
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|C`, {
				user: findUser?._id,
				title: "commission",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let debitWallet =
			req?.userDomain === "test"
				? findWallet?.test_commission
				: findWallet?.commission;

		var newWallet = new WalletHistory({
			user: findWallet?.user,
			prevBalance: Number(debitWallet),
			balance: Number(debitWallet) - Number(amount),
			type: "debit",
			deviceProperties: req?.deviceInfo,
			description: "Commision wallet deduction by the admin",
			amount,
			case: "manual",
			domain: req?.userDomain,
			channel: req?.userAuth,
			item_id: wallet_item_id,
			data: req?.body,
			authorizer: req?.user?._id,
			title: "commission",
		});
		await newWallet?.save();

		let update =
			req?.userDomain === "test"
				? {
						test_commission:
							Number(findWallet?.test_commission) - Number(amount),
				  }
				: { commission: Number(findWallet?.commission) - Number(amount) };
		await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);

		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `manually debited ${findUser?.lastName} ${
				findUser?.firstName
			} commission wallet with NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
			domain: req?.userDomain,
			reference: newWallet?._id,
			IdPath: "History",
			data: newWallet,
			deviceProperties: req?.deviceInfo,
		});

		await newActivity?.save();

		res.json({
			msg: `${findUser?.lastName} ${
				findUser?.firstName
			} commission wallet debitted with NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)}`,
			data: {
				...newWallet?._doc,
				user: {
					email: findUser?.email,
					lastName: findUser?.lastName,
					firstName: findUser?.firstName,
					telephone: findUser?.telephone,
				},
			},
		});
	} catch (error) {
		if (newWallet) {
			await WalletHistory.findByIdAndDelete(newWallet?._id);
			let update =
				req?.userDomain === "test"
					? {
							test_commission:
								Number(findWallet?.test_commission) - Number(amount),
					  }
					: { commission: Number(findWallet?.commission) - Number(amount) };
			await WalletModel.findOneAndUpdate({ user: findWallet?.user }, update);
		}
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const setWalletPin = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { pin, oldPin } = req.body,
			errArr = [];

		if (pin.length !== 4)
			errArr.push({ msg: "Pin expected to be 4 digits", param: "pin" });

		if (!/^\d+$/.test(pin))
			errArr.push({ msg: "Pin can only contain digits", param: "pin" });

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let wallet = await WalletModel.findOne({ user: req?.user?._id });
		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");
		if (req?.method?.toUpperCase() === "PUT") {
			if (!wallet?.wallet_pin)
				return ErrorResponse(
					res,
					404,
					"Transaction pin not yet set for an update",
					"wallet"
				);

			let isMatch = await bcrypt.compare(oldPin, wallet?.wallet_pin);
			if (!isMatch)
				errArr.push({
					msg: "Invalid old pin...",
					param: "oldPin",
				});

			if (!pin || pin.length !== 4)
				errArr.push({
					msg: `${pin}, Pin length required of 4...`,
					param: "pin",
				});

			let isMatch2 = await bcrypt.compare(pin, wallet?.wallet_pin);

			// If error
			if (isMatch2)
				errArr.push({
					msg: "Old pin and intending new pin cannot be the same...",
					param: "pin",
				});
		}
		if (req?.method?.toUpperCase() === "POST")
			if (wallet?.wallet_pin)
				return ErrorResponse(
					res,
					404,
					"Transaction pin has already been set",
					"wallet"
				);

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let salt = await bcrypt.genSalt(12);
		let savedPin = await bcrypt.hash(pin, salt);

		await WalletModel.findByIdAndUpdate(
			wallet?._id,
			{
				wallet_pin: savedPin,
				wallet_pin_date: Date.now(),
			},
			{ new: true }
		);

		let newWallet = await WalletModel.findOne({ user: req?.user?._id });

		res.json({
			msg: "Transaction pin successfully set",
			data: {
				...newWallet?._doc,
				wallet_pin: newWallet?.wallet_pin ? true : false,
			},
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const disableWalletPin = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { pin } = req.body,
			errArr = [];

		if (pin.length !== 4)
			errArr.push({ msg: "Pin expected to be 4 digits", param: "pin" });

		if (!/^\d+$/.test(pin))
			errArr.push({ msg: "Pin can only contain digits", param: "pin" });

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let wallet = await WalletModel.findOne({ user: req?.user?._id });
		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");
		if (!wallet?.wallet_pin)
			return ErrorResponse(
				res,
				404,
				"Transaction pin not yet set for disabling",
				"wallet"
			);
		let isMatch = await bcrypt.compare(pin, wallet?.wallet_pin);
		if (!isMatch)
			errArr.push({
				msg: "Invalid pin...",
				param: "pin",
			});

		if (errArr.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		await WalletModel.findByIdAndUpdate(
			wallet?._id,
			{
				wallet_pin: "",
				wallet_pin_date_disabled: Date.now(),
			},
			{ new: true }
		);

		let newWallet = await WalletModel.findOne({ user: req?.user?._id });

		res.json({
			msg: "Transaction pin successfully disabled",
			data: {
				...newWallet?._doc,
				wallet_pin: newWallet?.wallet_pin ? true : false,
			},
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const fundWalletMonnify = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.fundWallet !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWallet"
			);

		if (usecase?.[0]?.fundWalletMonnifyCard !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWalletMonnifyCard"
			);

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		if (!process.env?.MONNIFY_API_KEY && !envAlt?.monnifyApiKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		console.log({ body: req?.body });
		// let { transactionReference } = req?.body;

		// if (process.env?.MONNIFY_SECRET_KEY) {
		// 	try {
		// 		var resAuth = await axios.post(
		// 			`/api/v1/auth/login`,
		// 			{},
		// 			{
		// 				baseURL: process?.env?.MONNIFY_API_ENDPOINT,
		// 				auth: {
		// 					username: process?.env?.MONNIFY_API_KEY,
		// 					password: process?.env?.MONNIFY_SECRET_KEY,
		// 				},
		// 			}
		// 		);
		// 	} catch (error) {
		// 		console.log({ error: error.message });
		// 		console.log({ errorAPIMonnify: error.response?.data });
		// 		return ErrorResponse(
		// 			res,
		// 			400,
		// 			error?.response?.data?.error_description
		// 				? error?.response?.data?.error_description
		// 				: error?.message
		// 		);
		// 	}
		// 	if (resAuth?.data?.responseBody?.accessToken) {
		// 		console.log(
		// 			{
		// 				dat: resAuth?.data?.responseBody,
		// 			},
		// 			"hi"
		// 		);
		// 		try {
		// 			console.log({
		// 				ref: transactionReference,
		// 				ref2: req?.body?.transactionReference,
		// 			});
		// 			var resMon = await axios.get(
		// 				`/api/v2/transactions/${req?.body?.transactionReference}`,
		// 				{
		// 					baseURL: process?.env?.MONNIFY_API_ENDPOINT,
		// 					headers: {
		// 						Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
		// 					},
		// 				}
		// 			);
		// 			console.log({ dataMon: resMon?.data?.responseBody });
		// 		} catch (error) {
		// 			console.log({ error: error.message });
		// 			console.log({ errorAPIMonnify: error.response?.data });
		// 			return ErrorResponse(
		// 				res,
		// 				400,
		// 				error?.response?.data?.responseMessage
		// 					? error?.response?.data?.responseMessage
		// 					: error?.message
		// 			);
		// 		}
		// 	}
		// }

		// var walletId = await WalletModel.findOne({ user: req?.user?._id });

		// if (resMon?.data?.responseBody?.paymentStatus === "PAID") {
		// 	var eventData = resMon?.data?.responseBody;

		// 	let findPender = await PendingHistoryModel?.findOne({
		// 		"data.transactionReference": eventData?.transactionReference,
		// 	});

		// 	if (!findPender && walletId) {
		// 		try {
		// 			var wallet_item_id = await getSerialNo(
		// 				res,
		// 				WalletHistory,
		// 				`${process.env?.AGENT_ACCOUNT_NAME?.toUpperCase()
		// 					?.split(" ")
		// 					?.join("|")}|WH|W`,
		// 				{
		// 					user: walletId?.user,
		// 					title: "wallet",
		// 				}
		// 			);
		// 		} catch (error) {
		// 			console.log({ error: error.message });
		// 			return ErrorResponse(res, 400, error.message);
		// 		}

		// 		var newWallet = new WalletHistory({
		// 			user: walletId?.user,
		// 			prevBalance: walletId?.available,
		// 			balance: walletId?.available + Number(eventData?.settlementAmount),
		// 			type: "credit",
		// 			title: "wallet",
		// 			usage: "wallet",
		// 			description: `User funded wallet through ${
		// 				eventData?.product?.type?.toUpperCase() === "RESERVED_ACCOUNT"
		// 					? "virtual account"
		// 					: eventData?.paymentMethod?.trim()?.toLowerCase()
		// 			}`,
		// 			data: eventData,
		// 			amount: Number(eventData?.settlementAmount),
		// 			item_id:
		// 				eventData?.product?.type?.toUpperCase() !== "RESERVED_ACCOUNT"
		// 					? eventData?.product?.reference?.includes("WH|W")
		// 						? eventData?.product?.reference
		// 						: wallet_item_id
		// 					: wallet_item_id,
		// 			status: usecase?.[0]?.autoFund !== "enable" ? false : true,
		// 			statusText:
		// 				usecase?.[0]?.autoFund !== "enable" ? "pending" : "funded",
		// 		});
		// 		await newWallet?.save();
		// 		if (usecase?.[0]?.autoFund === "enable") {
		// 			await WalletModel.findOneAndUpdate(
		// 				{ user: walletId?.user },
		// 				{
		// 					available:
		// 						Number(walletId?.available) +
		// 						Number(eventData?.settlementAmount),
		// 				},
		// 				{ new: true }
		// 			);
		// 		}
		// 		let pender = new PendingHistoryModel({
		// 			data: eventData,
		// 			user: walletId?.user,
		// 			amount: eventData?.settlementAmount,
		// 			statusText: eventData?.paymentStatus,
		// 			status: true,
		// 			type:
		// 				eventData?.product?.type?.toUpperCase() === "RESERVED_ACCOUNT"
		// 					? "virtual"
		// 					: eventData?.paymentMethod?.trim()?.toLowerCase(),
		// 			action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
		// 			wallet: newWallet,
		// 			provider: "monnify",
		// 		});

		// 		await pender?.save();

		// 		let newNotification = new NotificationModel({
		// 			user: walletId?.user,
		// 			title: "Monnify",
		// 			recipients: [walletId?.user],
		// 			message: `Wallet funding ${
		// 				eventData?.paymentMethod
		// 			} of NGN ${numberWithCommas(eventData?.settlementAmount)} ${
		// 				eventData?.paymentStatus
		// 			}: ${eventData?.paymentDescription}`,
		// 		});
		// 		await newNotification?.save();
		// 	}
		// }

		res.json({
			msg: `Your wallet funding ${req?.body?.status}, ${
				req?.body?.status === "SUCCESS"
					? "your wallet will be credited upon approval from payment gateway provider"
					: ""
			}`,
			data: null,
			status: req?.body?.status,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getWalletFundingHistory = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};

		let { provider, search, startDate, endDate } = req?.query;
		if (provider === "transfer") {
			provider = "wallet";
		}
		let find = {
			provider: provider?.toLowerCase(),
			wallet: { $exists: true },
		};

		let findType = await PendingHistoryModel.findOne({
			provider: provider?.toLowerCase(),
		});

		if (!findType)
			return ErrorResponse(
				res,
				400,
				`${provider}, Invalid provider type`,
				"provider"
			);

		if (startDate || endDate) {
			if (moment(startDate).isValid() || moment(endDate).isValid()) {
				let createdAt = {};

				if (moment(startDate).isValid()) {
					let today = moment(startDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$gte: date,
					};
				}

				if (moment(endDate).isValid()) {
					let today = moment(endDate).utcOffset("+0100");
					let date = today.toISOString();

					createdAt = {
						...createdAt,
						$lt: date,
					};
				}

				find = {
					...find,
					createdAt,
				};
			}
		}

		if (search) {
			let searchUsers = await UserModel.find({
					$or: [
						{
							firstName: search,
						},
						{
							lastName: search,
						},
						{ email: search },
						{ telephone: search },
					],
				}),
				users = [];

			for (let i = 0; i < searchUsers.length; i++) {
				users?.push(searchUsers?.[i]?._id);
			}

			// let checker;
			// if (provider === "monnify")
			// 	checker = {
			// 		"data.transactionReference": search,
			// 	};
			// if (provider === "flutterwave") checker = { "data.flw_ref": search };
			// if (provider === "paystack") checker = { "data.reference": search };
			// if (provider === "budpay") checker = { "data.reference": search };

			let find2 = [{ reference: search }];
			if (!isNaN(search)) {
				find2 = [
					...find2,
					{
						amount: search,
					},
				];
			}
			if (searchUsers?.length > 0) find2 = [...find2, { user: { $in: users } }];
			find = {
				...find,
				$or: [...find2],
			};
		}

		// let features = new APIfeatures(
		// 	PendingHistoryModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let data = await features.query
		// 	// .populate(
		// 	// 	"user wallet wallet2",
		// 	// 	"avatar lastName firstName email type balance amount prevBalance item_id privilege"
		// 	// )
		// 	.populate({
		// 		param: "user wallet wallet2",
		// 		select:
		// 			"avatar lastName firstName email type balance amount prevBalance item_id privilege user telephone",
		// 		populate: {
		// 			param: "user",
		// 			select: "lastName firstName email privilege telephone",
		// 			strictPopulate: false,
		// 		},
		// 		strictPopulate: false,
		// 	});
		// // .select("-data")

		// let totalData = await PendingHistoryModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalData,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data?.length
		// );
		let paginator = await Paginator(PendingHistoryModel, find, {
			...req?.query,
			populate: {
				path: "user wallet wallet2 authorizer",
				select:
					"avatar lastName firstName email type balance amount prevBalance item_id privilege user telephone",
				populate: {
					path: "user",
					select: "lastName firstName email privilege telephone",
					strictPopulate: false,
				},
				strictPopulate: false,
			},
			sort: "-createdAt",
		});

		let main = {
			msg: `${provider} funding wallet successfully retrieved`,
			...paginator,
			search,
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const initiateMonnifyFunding = async (req, res) => {
	try {
		var usecase = await UseCaseModel.find();

		if (usecase?.[0]?.fundWallet !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWallet"
			);

		if (usecase?.[0]?.fundWalletMonnifyCard !== "enable")
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"fundWalletMonnifyCard"
			);
		// var tokenBiller = await GatewayModel.findOne({
		// 		billerId: { $regex: "budpay", $options: "i" },
		// 	}),
		// 	billerKey = tokenBiller?.apiKey || process.env?.MONNIFY_API_KEY;
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var billerKey = envAlt?.monnifyApiKey || process.env?.MONNIFY_API_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"budpay"
			);

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var { amount } = req.body;

		if (Number(amount) <= 0)
			return ErrorResponse(
				res,
				400,
				"Invalid amount, kindly double check",
				"amount"
			);

		if (usecase?.[0]?.cardFundingMini > Number(amount))
			return ErrorResponse(
				res,
				400,
				`Minimum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMini).toFixed(2)
				)}`,
				"cardFundingMini"
			);
		if (usecase?.[0]?.cardFundingMax < Number(amount))
			return ErrorResponse(
				res,
				400,
				`Maximum amount that can be initiated is NGN ${numberWithCommas(
					Number(usecase?.[0]?.cardFundingMax).toFixed(2)
				)}`,
				"cardFundingMax"
			);

		try {
			let today = moment(moment().subtract(24, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, `WH|W`, {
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

		let data = {
			amount: Number(amount),
			customerName: `${req?.user?.lastName || ""} ${
				req?.user?.firstName || ""
			}`,
			customerEmail: req?.user?.email,
			paymentReference: wallet_item_id,
			// "paymentDescription": "Trial transaction",
			currencyCode: "NGN",
			contractCode:
				envAlt?.monnifyContractCode || process.env.MONNIFY_CONTRACT_CODE,
			// "redirectUrl": "https://my-merchants-page.com/transaction/confirm",
			// "paymentMethods":["CARD","ACCOUNT_TRANSFER"]
		};
		console.log({ datum: data });
		try {
			var resAuth = await axios.post(
				`/api/v1/auth/login`,
				{},
				{
					baseURL:
						envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
					auth: {
						username: envAlt?.monnifyApiKey || process?.env?.MONNIFY_API_KEY,
						password:
							envAlt?.monnifySecretKey || process?.env?.MONNIFY_SECRET_KEY,
					},
				}
			);
		} catch (error) {
			console.log({ error: error.message });
			console.log({ errorAPIMonnify: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.error_description
					? error?.response?.data?.error_description
					: error?.message
			);
		}
		if (resAuth?.data?.responseBody?.accessToken) {
			try {
				var resp = await axios.post(
					`/api/v1/merchant/transactions/init-transaction`,
					data,
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						auth: {
							username: envAlt?.monnifyApiKey || process?.env?.MONNIFY_API_KEY,
							password:
								envAlt?.monnifySecretKey || process?.env?.MONNIFY_SECRET_KEY,
						},
					}
				);
				console.log({ resp: resp?.data });
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIMonnify: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.error_description
						? error?.response?.data?.error_description
						: error?.message
				);
			}
		}
		res.json({
			msg: resp?.data?.responseMessage,
			data: resp?.data?.responseBody,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getCommissionStat = async (req, res) => {
	try {
		let { year } = req?.query;

		if (!year) year = moment().format("YYYY");

		let nFind = [
				{
					$group: {
						_id: {
							month: {
								$month: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			nFindDaily = [
				{
					$group: {
						_id: {
							day: {
								$dayOfYear: { date: "$createdAt", timezone: "Africa/Lagos" },
							},
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			nFindWeekly = [
				{
					$group: {
						_id: {
							week: { $week: { date: "$createdAt", timezone: "Africa/Lagos" } },
							year: { $year: { date: "$createdAt", timezone: "Africa/Lagos" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mainMatch = {
				domain: "live",
				type: "credit",
				title: "commission",
			},
			mFind = {
				$match: {
					...mainMatch,
					usage: "airtime",
				},
			},
			mFindAirtimePin = {
				$match: {
					...mainMatch,
					usage: "airtime_pin",
				},
			},
			mFindCables = {
				$match: {
					...mainMatch,
					usage: "cables",
				},
			},
			mFindEducation = {
				$match: {
					...mainMatch,
					usage: "education",
				},
			},
			mFindElectricity = {
				$match: {
					...mainMatch,
					usage: "electricity",
				},
			},
			find1F = [mFindCables, ...nFind],
			find2F = [mFindCables, ...nFindDaily],
			find3F = [mFindCables, ...nFindWeekly],
			find1M = [mFind, ...nFind],
			find2M = [mFind, ...nFindDaily],
			find3M = [mFind, ...nFindWeekly],
			find1P = [mFindAirtimePin, ...nFind],
			find2P = [mFindAirtimePin, ...nFindDaily],
			find3P = [mFindAirtimePin, ...nFindWeekly],
			find1B = [mFindEducation, ...nFind],
			find2B = [mFindEducation, ...nFindDaily],
			find3B = [mFindEducation, ...nFindWeekly],
			find1I = [mFindElectricity, ...nFind],
			find2I = [mFindElectricity, ...nFindDaily],
			find3I = [mFindElectricity, ...nFindWeekly];

		let dash1Cables = await WalletHistory.aggregate(find1F),
			dash2Cables = await WalletHistory.aggregate(find2F),
			dash3Cables = await WalletHistory.aggregate(find3F),
			dash1Airtime = await WalletHistory.aggregate(find1M),
			dash2Airtime = await WalletHistory.aggregate(find2M),
			dash3Airtime = await WalletHistory.aggregate(find3M),
			dash1AirtimePin = await WalletHistory.aggregate(find1P),
			dash2AirtimePin = await WalletHistory.aggregate(find2P),
			dash3AirtimePin = await WalletHistory.aggregate(find3P),
			dash1Education = await WalletHistory.aggregate(find1B),
			dash2Education = await WalletHistory.aggregate(find2B),
			dash3Education = await WalletHistory.aggregate(find3B),
			dash1Electricity = await WalletHistory.aggregate(find1I),
			dash2Electricity = await WalletHistory.aggregate(find2I),
			dash3Electricity = await WalletHistory.aggregate(find3I);

		let daily = [],
			weekly = [],
			monthly = [];

		for (let m = 1; m < 13; m++) {
			let findCablesMonthly = dash1Cables?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeMonthly = dash1Airtime?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimePinMonthly = dash1AirtimePin?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationMonthly = dash1Education?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findElectricityMonthly = dash1Electricity?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			monthly?.push({
				month: m,
				airtimeCount: findAirtimeMonthly?.count ? findAirtimeMonthly?.count : 0,
				airtimeTotal: findAirtimeMonthly?.total ? findAirtimeMonthly?.total : 0,
				cablesCount: findCablesMonthly?.count ? findCablesMonthly?.count : 0,
				cablesTotal: findCablesMonthly?.total ? findCablesMonthly?.total : 0,
				airtime_pinCount: findAirtimePinMonthly?.count
					? findAirtimePinMonthly?.count
					: 0,
				airtime_pinTotal: findAirtimePinMonthly?.total
					? findAirtimePinMonthly?.total
					: 0,
				educationCount: findEducationMonthly?.count
					? findEducationMonthly?.count
					: 0,
				educationTotal: findEducationMonthly?.total
					? findEducationMonthly?.total
					: 0,
				electricityCount: findElectricityMonthly?.count
					? findElectricityMonthly?.count
					: 0,
				electricityTotal: findElectricityMonthly?.total
					? findElectricityMonthly?.total
					: 0,
			});
		}
		for (let w = 1; w < 53; w++) {
			let findCablesWeekly = dash3Cables?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeWeekly = dash3Airtime?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimePinWeekly = dash3AirtimePin?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationWeekly = dash3Education?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findElectricityWeekly = dash3Electricity?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			weekly?.push({
				week: w,
				airtimeCount: findAirtimeWeekly?.count ? findAirtimeWeekly?.count : 0,
				airtimeTotal: findAirtimeWeekly?.total ? findAirtimeWeekly?.total : 0,
				cablesCount: findCablesWeekly?.count ? findCablesWeekly?.count : 0,
				cablesTotal: findCablesWeekly?.total ? findCablesWeekly?.total : 0,
				airtime_pinCount: findAirtimePinWeekly?.count
					? findAirtimePinWeekly?.count
					: 0,
				airtime_pinTotal: findAirtimePinWeekly?.total
					? findAirtimePinWeekly?.total
					: 0,
				educationCount: findEducationWeekly?.count
					? findEducationWeekly?.count
					: 0,
				educationTotal: findEducationWeekly?.total
					? findEducationWeekly?.total
					: 0,
				electricityCount: findElectricityWeekly?.count
					? findElectricityWeekly?.count
					: 0,
				electricityTotal: findElectricityWeekly?.total
					? findElectricityWeekly?.total
					: 0,
			});
		}
		for (let d = 1; d < 367; d++) {
			let findCablesDaily = dash2Cables?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeDaily = dash2Airtime?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimePinDaily = dash2AirtimePin?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationDaily = dash2Education?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findElectricityDaily = dash2Electricity?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			daily?.push({
				day: d,
				airtimeCount: findAirtimeDaily?.count ? findAirtimeDaily?.count : 0,
				airtimeTotal: findAirtimeDaily?.total ? findAirtimeDaily?.total : 0,
				cablesCount: findCablesDaily?.count ? findCablesDaily?.count : 0,
				cablesTotal: findCablesDaily?.total ? findCablesDaily?.total : 0,
				airtime_pinCount: findAirtimePinDaily?.count
					? findAirtimePinDaily?.count
					: 0,
				airtime_pinTotal: findAirtimePinDaily?.total
					? findAirtimePinDaily?.total
					: 0,
				educationCount: findEducationDaily?.count
					? findEducationDaily?.count
					: 0,
				educationTotal: findEducationDaily?.total
					? findEducationDaily?.total
					: 0,
				electricityCount: findElectricityDaily?.count
					? findElectricityDaily?.count
					: 0,
				electricityTotal: findElectricityDaily?.total
					? findElectricityDaily?.total
					: 0,
			});
		}

		let main = {
			msg: "Wallet commission statistics successfully retrieved",
			data: {
				monthly,
				weekly,
				daily,
			},
		};

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 5
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateVirtualAccount = async (req, res) => {
	try {
		let find = {};
		if (req?.query?.wallet_id)
			find = {
				wallet_id: { $in: [req?.query?.wallet_id] },
			};

		var wallets = await WalletModel.find(find);

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "monnify", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.monnifySecretKey ||
				process.env?.MONNIFY_SECRET_KEY,
			billerApi =
				tokenBiller?.secondApiKey ||
				envAlt?.monnifyApiKey ||
				process.env?.MONNIFY_API_KEY;

		console.log({ tokenBiller });

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
			// getAllAvailableBanks: true,
			getAllAvailableBanks: false,
			preferredBanks: ["035", "232", "50515"],
		};
		try {
			var resAuth = await axios.post(
				`/api/v1/auth/login`,
				{},
				{
					baseURL:
						envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
					auth: {
						username: billerApi,
						password: billerKey,
					},
				}
			);
		} catch (error) {
			console.log({ error: error.message });
			console.log({ errorAPIMonnify: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.error_description
					? error?.response?.data?.error_description
					: error?.message
			);
		}
		for (let w = 0; w < wallets?.length; w++) {
			const wallet = wallets?.[w];

			try {
				var resMon = await axios.get(
					`/api/v2/bank-transfer/reserved-accounts/${wallet?.wallet_id}`,
					// `/api/v1/bank-transfer/reserved-accounts/add-linked-accounts/${wallet?.wallet_id}`,
					// data,
					{
						baseURL:
							envAlt?.monnifyApiEndpoint || process?.env?.MONNIFY_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${resAuth?.data?.responseBody?.accessToken}`,
						},
					}
				);
				// if (resMon?.data?.responseBody)
				// 	await WalletModel.findByIdAndUpdate(wallet?._id, {
				// 		monnifyAccount: resMon?.data?.responseBody,
				// 	});
				console.log(
					{
						response: resMon?.data?.responseBody,
						previous: wallet?.monnifyAccount,
					},
					wallet?.wallet_id
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIMonnify: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.responseMessage
						? error?.response?.data?.responseMessage
						: error?.message
				);
			}
		}

		res.status(201).json({
			msg: `Virtual account successfully generated`,
			data: req?.query?.wallet_id
				? {
						response: resMon?.data?.responseBody,
						previous: wallets?.[0]?.monnifyAccount,
						wallet: wallets?.[0]?.wallet_id,
				  }
				: null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generatePayvesselVirtualAccount = async (req, res) => {
	try {
		let { firstName, lastName, email, telephone } = req.user;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			findUser = await UserModel.findById(req?.user?._id);

		var usecase = await UseCaseModel.find();

		if (!findUser?.bvnNumber)
			return ErrorResponse(
				res,
				400,
				"Please update your profile BVN Number to proceed",
				"bvnNumber"
			);
		var reverseConvertBVN;
		if (findUser?.bvnNumber)
			reverseConvertBVN = Buffer.from(findUser?.bvnNumber, "base64").toString(
				"binary"
			);

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "payvessel", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.payvesselApiKey ||
				process.env?.PAYVESSEL_API_KEY,
			billerSecret =
				tokenBiller?.secondApiKey ||
				envAlt?.payvesselSecretKey ||
				process.env?.PAYVESSEL_SECRET_KEY,
			billerBusiness =
				tokenBiller?.thirdApiKey ||
				envAlt?.payvesselBusinessID ||
				process.env?.PAYVESSEL_BUSINESS_ID;

		// console.log({billerBusiness, billerKey, billerSecret});

		if (!billerKey || !billerSecret || !billerBusiness)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
			accountReference: wallet?.wallet_id,
			email,
			name: `${firstName} ${lastName}`,
			businessid: billerBusiness,
			bankcode: ["120001", "101"],
			account_type: "STATIC",
			phoneNumber: telephone,
		};

		if (reverseConvertBVN) {
			data.bvn = reverseConvertBVN;
		}

		if (data?.bvn) {
			try {
				var resPayVessel = await axios.post(
					`https://api.payvessel.com/api/external/request/customerReservedAccount/`,
					data,
					{
						headers: {
							"api-key": billerKey,
							"api-secret": `Bearer ${billerSecret}`,
							"Content-Type": "application/json",
						},
					}
				);
				console.log({
					resPayCheck: resPayVessel?.data?.data || resPayVessel?.data,
					user: req?.user,
				});
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{ payvesselAccount: resPayVessel?.data?.data || resPayVessel?.data }
				);
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIPayvessel: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.responseMessage
						? error?.response?.data?.responseMessage
						: error?.message
				);
			}
		}

		res.status(201).json({
			status: "Okay",
			msg: `Virtual account successfully generated`,
			data: resPayVessel?.data || null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const WebhookLinkPayvessel = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "payvessel", $options: "i" },
			}),
			billerKey =
				tokenBiller?.secondApiKey ||
				envAlt?.payvesselSecretKey ||
				process.env?.PAYVESSEL_SECRET_KEY;
		const payvessel_signature =
			req.header?.("HTTP_PAYVESSEL_HTTP_SIGNATURE") ||
			req?.headers?.["payvessel-http-signature"];
		const ipAddress = ["3.255.23.38", "162.246.254.36"];
		const ip_address = req.connection.remoteAddress;

		let hash = crypto
			.createHmac("sha512", billerKey)
			.update(JSON.stringify(req.body))
			.digest("hex");
		// hash2 = crypto
		// 	.createHmac("sha256", billerKey)
		// 	.update(JSON.stringify(req.body))
		// 	.digest("hex");
		let payload = req?.body;
		console.log(
			{
				payload,
				// customer: payload?.customer,
				// order: payload?.order,
				// transaction: payload?.transaction,
				hash,
				// hash2,
				payvessel_signature,
				// header: req?.header,
				headers: req?.headers,
				// secret: billerKey,
				ip_address,
				ipAddress,
				signature: req.header?.("HTTP_PAYVESSEL_HTTP_SIGNATURE"),
			},
			"webhook"
		);

		const data = payload;
		const amount = Number(data?.order?.amount);
		const settlementAmount = Number(data?.order?.settlement_amount);
		const fee = Number(data?.order?.fee);
		const reference = data?.transaction?.reference;
		const description = data?.order?.description;

		// if (hash !== payvessel_signature && !ipAddress.includes(ip_address)) {
		// 	return ErrorResponse(res, 400, "Invalid signature");
		// }

		let userFind = await UserModel.findOne({
			email: data?.customer?.email?.toLowerCase(),
			// telephone: data?.customer?.phone,
		});
		console.log({ user: userFind?.email }, "payvessel");
		var usecase = await UseCaseModel.find();

		var walletId = await WalletModel.findOne({
				user: userFind?._id,
			}),
			mainAmount = settlementAmount,
			fundCharge = 0;

		let findPender = await PendingHistoryModel?.findOne({
			"data.transaction.reference": reference,
		});

		if (!findPender && walletId && userFind) {
			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(mainAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `Linked Account Funding(Payvessel): ${
					description || "virtual"
				}`,
				data,
				amount: Number(mainAmount),
				item_id: reference,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText:
					usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						$inc: { available: Number(mainAmount) },
					},
					{ new: true }
				);
			}

			let pender = new PendingHistoryModel({
				data,
				user: walletId?.user,
				amount: mainAmount,
				statusText: data?.message || "successful",
				status: true,
				type: data?.channel || "virtual",
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "payvessel",
				gain: fundCharge || 0,
				reference,
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "Payvessel",
				recipients: [walletId?.user],
				message: `Wallet funding of NGN ${numberWithCommas(
					mainAmount
				)} ${description}`,
			});

			await newNotification?.save();
			req.user = userFind;

			await referralSystem(
				req,
				res,
				usecase,
				mainAmount,
				"payvessel",
				"wallet"
			);

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");
		}

		res.json({ message: "success" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generateBillStackVirtualAccount = async (req, res) => {
	try {
		let { firstName, lastName, email, telephone } = req.user;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			findUser = await UserModel.findById(req?.user?._id);

		if (!findUser?.bvnNumber)
			return ErrorResponse(
				res,
				400,
				"Please update your profile BVN Number to proceed",
				"bvnNumber"
			);
		var reverseConvertBVN;
		if (findUser?.bvnNumber)
			reverseConvertBVN = Buffer.from(findUser?.bvnNumber, "base64").toString(
				"binary"
			);

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "billstack", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.billstackSecretKey ||
				process.env?.BILLSTACK_SECRET_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
			reference: wallet?.wallet_id,
			email,
			phone: telephone,
			firstName,
			lastName,
		};

		if (reverseConvertBVN) {
			data.bvn = reverseConvertBVN;
		}
		let possibleAccounts = [
				// "9PSB",
				"SAFEHAVEN",
				"PROVIDUS",
				"BANKLY",
				"PALMPAY",
			],
			newResolution = { references: [wallet?.wallet_id] };

		if (
			!["Durable Telecommunications"]?.includes(process.env.AGENT_ACCOUNT_NAME)
		)
			possibleAccounts = ["9PSB", ...possibleAccounts];
		if (data?.bvn) {
			for (let p = 0; p < possibleAccounts.length; p++) {
				const element = possibleAccounts[p];

				try {
					var resBillStack = await axios.post(
						`https://api.billstack.co/v2/thirdparty/generateVirtualAccount/`,
						{
							...data,
							bank: element,
							reference: `${data?.reference}-${element}`,
						},
						{
							headers: {
								"Authorization": `Bearer ${billerKey}`,
								"Content-Type": "application/json",
							},
						}
					);
					let newBill = resBillStack.data?.data || resBillStack.data;
					console.log({
						resBill: newBill,
						element,
						account: newBill?.account,
						resBillStack: resBillStack?.data,
					});
					if (!resBillStack?.data?.status) {
						let possibleIgnore = [
							"Mutliple request at a time for same email",
							`${element} already reserved`,
							`Cannot reserve ${element} account at the moment.`,
							`Provider not reachable.`,
						];
						if (
							!possibleIgnore
								?.map(it => it?.toLowerCase())
								?.includes(newBill?.message?.toLowerCase())
						)
							return ErrorResponse(res, 400, newBill?.message);
					}
					let newRef = [
							...newResolution?.references,
							newBill?.reference,
						]?.filter(it => it),
						newReturnRef = [...new Set(newRef)];
					if (newResolution?.account) {
						let newArray = [...newResolution?.account],
							newBankArr = [];
						newBill?.account?.forEach(it => {
							let findExist = newArray?.find(ic => ic?.bank_id === it?.bank_id);
							if (!findExist) newArray?.push(it);
						});

						for (let n = 0; n < newArray.length; n++) {
							const element = newArray[n];
							let findExist = newBankArr?.find(
								ic => ic?.bank_id === element?.bank_id
							);
							// console.log({ findExist, element });

							if (!findExist) newBankArr?.push(element);
						}

						newResolution = {
							...newResolution,
							account: [
								...new Map(newBankArr.map(obj => [obj.bank_id, obj])).values(),
							],
							// account: [...new Set(newArray)],
							references: newReturnRef,
						};
					} else {
						newResolution = {
							...newResolution,
							...newBill,
							references: newReturnRef,
						};
					}
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIBillStack: error.response?.data });
					return ErrorResponse(
						res,
						400,
						error?.response?.data?.responseMessage
							? error?.response?.data?.responseMessage
							: error?.message
					);
				}
			}

			if (newResolution?.account) {
				let newBillStack = wallet?.billstackAccount;
				let newRef = [
						...newResolution?.references,
						newBillStack?.reference,
					]?.filter(it => it),
					newReturnRef = [...new Set(newRef)];
				if (newBillStack) {
					let newArray = [...newResolution?.account],
						newBankArr = [];
					newBillStack?.account?.forEach(it => {
						let findExist = newArray?.find(ic => ic?.bank_id === it?.bank_id);
						if (!findExist) newArray?.push(it);
					});
					for (let n = 0; n < newArray.length; n++) {
						const element = newArray[n];
						let findExist = newBankArr?.find(
							ic => ic?.bank_id === element?.bank_id
						);
						// console.log({ findExist, element });

						if (!findExist) newBankArr?.push(element);
					}
					newResolution = {
						...newResolution,
						account: [
							...new Map(newBankArr.map(obj => [obj.bank_id, obj])).values(),
						],
						references: newReturnRef,
					};
				}
				await WalletModel.findOneAndUpdate(
					{ user: req?.user?._id },
					{ billstackAccount: newResolution }
				);

				try {
					var resBillStack = await axios.post(
						`https://api.billstack.co/v2/thirdparty/upgradeVirtualAccount/`,
						{ customer: data?.email, bvn: data?.bvn },
						{
							headers: {
								"Authorization": `Bearer ${billerKey}`,
								"Content-Type": "application/json",
							},
						}
					);
					let newBill = resBillStack.data?.data || resBillStack.data;
					console.log({
						resBillVirtual: newBill,
						user: req?.user,
					});
				} catch (error) {
					console.log({ error: error.message });
					console.log({ errorAPIBillStack: error.response?.data });
					return ErrorResponse(
						res,
						400,
						error?.response?.data?.responseMessage
							? error?.response?.data?.responseMessage
							: error?.message
					);
				}
			}
		}

		res.status(201).json({
			status: "Okay",
			msg: `Virtual account successfully generated`,
			data: resBillStack?.data || null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

function getRemainingAmount(amountPaid, percentage, capped) {
	// const feePercentage = 0.005; // 0.5% fee
	// return amountPaid * (1 - feePercentage);

	let feePercentage = 0.005; // 0.5% fee
	if (percentage) feePercentage = percentage / 100;
	let fee = amountPaid * feePercentage;

	// Cap the fee at 50
	let cap = 50;
	if (capped) cap = capped;

	if (fee > cap) {
		fee = cap;
	}

	return amountPaid - fee;
}

export const WebhookLinkBillStack = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "billstack", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.billstackSecretKey ||
				process.env?.BILLSTACK_SECRET_KEY,
			agentAccountName =
				envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME;
		const billstack_signature =
			req.header?.("x-wiaxy-signature") || req?.headers?.["x-wiaxy-signature"];

		let hash = crypto.createHash("md5").update(billerKey).digest("hex");
		let payload = req?.body;
		console.log(
			{
				payload,
				hash,
				billstack_signature,
				headers: req?.headers,
				signature: req.header?.("x-wiaxy-signature"),
			},
			"webhook"
		);

		const data = payload?.data || payload;
		const settlementAmount = Number(data?.amount);
		const reference = data?.transaction_ref;
		const description = data?.description || data?.type;

		if (hash !== billstack_signature) {
			return ErrorResponse(res, 400, "Invalid signature");
		}

		var walletId = await WalletModel.findOne({
			"billstackAccount.references": { $in: [data?.reference] },
		});
		let userFind = await UserModel.findOne({
			_id: walletId?.user,
		});
		console.log({ user: userFind?.email }, "billstack");
		var usecase = await UseCaseModel.find(),
			mainAmount = getRemainingAmount(settlementAmount),
			fundCharge = 0;

		if (["Yema Telecom"]?.includes(agentAccountName)) {
			if (mainAmount > 20) {
				fundCharge = 20;
				mainAmount -= fundCharge;
			}
		}

		let findPender = await PendingHistoryModel?.findOne({
			"data.transaction_ref": reference,
		});

		if (!findPender && walletId && userFind) {
			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(mainAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `Linked Account Funding(Billstack): ${
					description || "virtual"
				}`,
				data,
				amount: Number(mainAmount),
				item_id: reference,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText:
					usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						$inc: { available: Number(mainAmount) },
					},
					{ new: true }
				);
			}

			let pender = new PendingHistoryModel({
				data,
				user: walletId?.user,
				amount: mainAmount,
				statusText: data?.message || "successful",
				status: true,
				type: data?.channel || "virtual",
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "billstack",
				gain: fundCharge || 0,
				reference,
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "BillStack",
				recipients: [walletId?.user],
				message: `Wallet funding of NGN ${numberWithCommas(
					mainAmount
				)} ${description}`,
			});

			await newNotification?.save();
			req.user = userFind;

			await referralSystem(
				req,
				res,
				usecase,
				mainAmount,
				"billstack",
				"wallet"
			);

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");
		}

		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

// function generateSignature(params, secretKey) {
// 	// Step 1: Sort the parameters alphabetically by their keys
// 	const sortedKeys = Object.keys(params).sort();

// 	// Step 2: Create a string by concatenating the key-value pairs
// 	let baseString = "";
// 	sortedKeys.forEach(key => {
// 		baseString += `${key}=${params[key]}&`;
// 	});

// 	// Step 3: Append the secret key to the string
// 	baseString += `key=${secretKey}`;

// 	// Step 4: Generate the MD5 hash of the string
// 	const hash = crypto.createHash("md5");
// 	hash.update(baseString);
// 	const signature = hash.digest("hex").toUpperCase(); // PalmPay requires the signature in uppercase

// 	return signature;
// }

export const generatePalmpayVirtualAccount = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id }),
			findUser = await UserModel.findById(req?.user?._id);

		if (!findUser?.bvnNumber)
			return ErrorResponse(
				res,
				400,
				"Please update your profile BVN Number to proceed",
				"bvnNumber"
			);
		var reverseConvertBVN;
		if (findUser?.bvnNumber)
			reverseConvertBVN = Buffer.from(findUser?.bvnNumber, "base64").toString(
				"binary"
			);

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		if (wallet?.palmpayAccount)
			return ErrorResponse(
				res,
				404,
				"Linked Virtual Account generated already",
				"wallet"
			);

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "palmpay", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.palmpayAppId ||
				process.env?.PALMPAY_APP_ID,
			billerPrivateKey =
				tokenBiller?.secondApiKey ||
				envAlt?.palmpayPrivateKey ||
				process.env.PALMPAY_PRIVATE_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
			// accountReference: telephone,
			accountReference: wallet?.wallet_id,
			email: req?.user?.email,
			identityType: "personal",
			virtualAccountName: `${req?.user?.firstName || ""} ${
				req?.user?.lastName || ""
			}`,
			customerName: `${req?.user?.firstName || ""} ${
				req?.user?.lastName || ""
			}`,
			status: "Enabled",
			version: "V2.0",
			requestTime: Date.now(),
			nonceStr,
		};

		// reverseConvertBVN = getUniquePasscode(11);

		if (reverseConvertBVN) {
			data.licenseNumber = reverseConvertBVN;
		}

		// console.log({ data });
		let newData = removeUndefined(data);
		// console.log({ newData });

		const { signature } = generateSignature(newData, billerPrivateKey);
		// console.log({ signature, billerPrivateKey });

		// let Signature = generateSignature(data, billerPrivateKey);

		if (data?.licenseNumber) {
			try {
				var resPalmPay = await axios.post(
					`https://open-gw-${
						process.env.MY_ENV !== "production" ? "daily" : "prod"
					}.palmpay-inc.com/api/v2/virtual/account/label/create`,
					data,
					{
						headers: {
							"Authorization": `Bearer ${billerKey}`,
							"Content-Type": "application/json",
							"Signature": signature,
							"countryCode": "NG",
						},
					}
				);
				let newPay = resPalmPay.data?.data || resPalmPay.data,
					resPalm = resPalmPay?.data;

				console.log({
					resPalm: newPay,
					signature,
					// user: req?.user,
				});
				if (resPalm?.respCode === "00000000") {
					await WalletModel.findOneAndUpdate(
						{ user: req?.user?._id },
						{
							palmpayAccount: {
								virtualAccountName: newPay?.virtualAccountName,
								virtualAccountNo: newPay?.virtualAccountNo,
								identityType: newPay?.identityType,
								accountReference: newPay?.accountReference,
								customerName: newPay?.customerName,
								status: newPay?.status,
								bankName: "Palmpay",
								createdAt: new Date(),
								updatedAt: new Date(),
								provider: "palmpay",
							},
						}
					);
				} else {
					return ErrorResponse(res, 400, resPalm?.respMsg, "palmpay");
				}
			} catch (error) {
				console.log({ error: error.message });
				console.log({ errorAPIPalmpay: error.response?.data });
				return ErrorResponse(
					res,
					400,
					error?.response?.data?.responseMessage
						? error?.response?.data?.responseMessage
						: error?.message
				);
			}
		}

		res.status(201).json({
			msg: `Virtual account successfully generated`,
			data: resPalmPay?.data?.data || resPalmPay?.data || null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const WebhookLinkPalmpay = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "palmpay", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.palmpayAppId ||
				process.env?.PALMPAY_APP_ID,
			billerPrivateKey =
				tokenBiller?.secondApiKey ||
				envAlt?.palmpayPrivateKey ||
				process.env.PALMPAY_PRIVATE_KEY,
			billerPublicKey =
				tokenBiller?.thirdApiKey ||
				envAlt?.palmpayPublicKey ||
				process.env.PALMPAY_PUBLIC_KEY;

		if (!billerKey)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"palmpay"
			);

		const { isVerified } = verifySignature(req?.body, billerPublicKey);

		if (!isVerified) {
			console.log(
				`Verification error | Invalid signature: order no-${body.orderNo} virtualAccount: ${body.virtualAccountNo}-${body.virtualAccountNo} payer: ${body.payerAccountName}`
			);
			return res.status(400).json({
				error: [{ msg: `Invalid signature`, path: "signature" }],
			});
		}

		let payload = req?.body;
		console.log(
			{
				payload,
				headers: req?.headers,
			},
			"webhook"
		);

		const data = payload;
		const settlementAmount = Number(data?.orderAmount / 100);
		const reference = data?.orderNo;
		const description = data?.orderDescription;

		var usecase = await UseCaseModel.find();

		var walletId = await WalletModel.findOne({
				"palmpayAccount.virtualAccountNo": payload?.virtualAccountNo,
			}),
			mainAmount = getRemainingAmount(settlementAmount, 0.5, 300),
			fundCharge = 0;

		let userFind = await UserModel.findOne({
			_id: walletId?.user,
		});

		console.log({ user: userFind?.email }, "palmpay");

		let findPender = await PendingHistoryModel?.findOne({
			"data.orderNo": reference,
		});

		if (!findPender && walletId && userFind) {
			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(mainAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `Linked Account Funding(Palmpay): ${
					description || "virtual"
				}`,
				data,
				amount: Number(mainAmount),
				item_id: reference,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText:
					usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						$inc: { available: Number(mainAmount) },
					},
					{ new: true }
				);
			}

			let pender = new PendingHistoryModel({
				data,
				user: walletId?.user,
				amount: mainAmount,
				statusText: "successful",
				status: true,
				type: data?.channel || "virtual",
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "palmpay",
				gain: fundCharge || 0,
				reference,
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "Palmpay",
				recipients: [walletId?.user],
				message: `Wallet funding of NGN ${numberWithCommas(amount)} from ${
					body.payerAccountName
				}`,
			});

			await newNotification?.save();
			req.user = userFind;

			await referralSystem(req, res, usecase, mainAmount, "palmpay", "wallet");

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");
		}

		res.json("success");
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const generatePaymentPointVirtualAccount = async (req, res) => {
	try {
		let { firstName, lastName, email, telephone } = req.user;

		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service not available for test channel",
				"domain"
			);

		var wallet = await WalletModel.findOne({ user: req?.user?._id });
		// findUser = await UserModel.findById(req?.user?._id);

		// var usecase = await UseCaseModel.find();

		// if (!findUser?.bvnNumber)
		// 	return ErrorResponse(
		// 		res,
		// 		400,
		// 		"Please update your profile BVN Number to proceed",
		// 		"bvnNumber"
		// 	);
		// var reverseConvertBVN;
		// if (findUser?.bvnNumber)
		// 	reverseConvertBVN = Buffer.from(findUser?.bvnNumber, "base64").toString(
		// 		"binary"
		// 	);

		if (!wallet) return ErrorResponse(res, 404, "Wallet not found", "wallet");

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "paymentpoint", $options: "i" },
			}),
			billerKey =
				tokenBiller?.apiKey ||
				envAlt?.paymentpointApiKey ||
				process.env?.PAYMENTPOINT_API_KEY,
			billerSecret =
				tokenBiller?.secondApiKey ||
				envAlt?.paymentpointSecretKey ||
				process.env?.PAYMENTPOINT_SECRET_KEY,
			billerBusiness =
				tokenBiller?.thirdApiKey ||
				envAlt?.paymentpointBusinessID ||
				process.env?.PAYMENTPOINT_BUSINESS_ID;

		// console.log({billerBusiness, billerKey, billerSecret});

		if (!billerKey || !billerSecret || !billerBusiness)
			return ErrorResponse(
				res,
				400,
				"This service is currently not available, please try again later",
				"monnify"
			);

		let data = {
			customer_id: wallet?.wallet_id,
			email,
			name: `${firstName} ${lastName}`,
			businessId: billerBusiness,
			bankCode: ["20946"],
			// account_type: "STATIC",
			phoneNumber: telephone,
		};

		// if (reverseConvertBVN) {
		// 	data.bvn = reverseConvertBVN;
		// }

		try {
			var resPaymentpoint = await axios.post(
				`https://api.paymentpoint.co/api/v1/createVirtualAccount`,
				data,
				{
					headers: {
						"api-key": billerKey,
						"Authorization": `Bearer ${billerSecret}`,
						"Content-Type": "application/json",
					},
				}
			);
			console.log({
				resPayCheck: resPaymentpoint?.data?.data || resPaymentpoint?.data,
				user: req?.user,
			});
			await WalletModel.findOneAndUpdate(
				{ user: req?.user?._id },
				{
					paymentpointAccount:
						resPaymentpoint?.data?.data || resPaymentpoint?.data,
				}
			);
		} catch (error) {
			console.log({ error: error.message });
			console.log({ errorAPIPaymentpoint: error.response?.data });
			return ErrorResponse(
				res,
				400,
				error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message
			);
		}

		res.status(201).json({
			status: "Okay",
			msg: `Virtual account successfully generated`,
			data: resPaymentpoint?.data || null,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const WebhookLinkPaymentPoint = async (req, res) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];
		var tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "paymentpoint", $options: "i" },
			}),
			billerKey =
				tokenBiller?.secondApiKey ||
				envAlt?.paymentpointSecretKey ||
				process.env?.PAYMENTPOINT_SECRET_KEY;
		const paymentpoint_signature = req?.headers?.["paymentpoint-signature"];

		let hash = crypto
			.createHmac("sha256", billerKey)
			.update(JSON.stringify(req.body))
			.digest("hex");
		let payload = req?.body;
		console.log(
			{
				payload,
				// customer: payload?.customer,
				// order: payload?.order,
				// transaction: payload?.transaction,
				hash,
				paymentpoint_signature,
				// header: req?.header,
				headers: req?.headers,
			},
			"webhook"
		);

		const data = payload;
		const amount = Number(data?.order?.amount_paid);
		const settlementAmount = Number(data?.settlement_amount);
		const fee = Number(data?.fee);
		const reference = data?.transaction_id;
		const description = data?.order?.description;

		if (hash !== paymentpoint_signature) {
			return ErrorResponse(res, 400, "Invalid signature");
		}

		let userFind = await UserModel.findOne({
			email: data?.customer?.email?.toLowerCase(),
		});
		console.log({ user: userFind?.email }, "paymentpoint");
		var usecase = await UseCaseModel.find();

		var walletId = await WalletModel.findOne({
				user: userFind?._id,
			}),
			mainAmount = settlementAmount,
			// mainAmount = getRemainingAmount(settlementAmount, 0.5, 50),
			fundCharge = 0;

		let findPender = await PendingHistoryModel?.findOne({
			"data.transaction_id": reference,
		});

		if (!findPender && walletId && userFind) {
			var newWallet = new WalletHistory({
				user: walletId?.user,
				prevBalance: walletId?.available,
				balance: walletId?.available + Number(mainAmount),
				type: "credit",
				title: "wallet",
				usage: "wallet",
				description: `Linked Account Funding(PaymentPoint): ${
					description || "virtual"
				}`,
				data,
				amount: Number(mainAmount),
				item_id: reference,
				status: usecase?.[0]?.autoFund !== "enable" ? false : true,
				statusText:
					usecase?.[0]?.autoFund !== "enable" ? "pending" : "successful",
			});
			await newWallet?.save();
			if (usecase?.[0]?.autoFund === "enable") {
				await WalletModel.findOneAndUpdate(
					{ user: walletId?.user },
					{
						$inc: { available: Number(mainAmount) },
					},
					{ new: true }
				);
			}

			let pender = new PendingHistoryModel({
				data,
				user: walletId?.user,
				amount: mainAmount,
				statusText: data?.message || "successful",
				status: true,
				type: data?.channel || "virtual",
				action: usecase?.[0]?.autoFund !== "enable" ? "pending" : "approved",
				wallet: newWallet,
				provider: "paymentpoint",
				gain: fundCharge || 0,
				reference,
			});

			await pender?.save();

			let newNotification = new NotificationModel({
				user: walletId?.user,
				title: "PaymentPoint",
				recipients: [walletId?.user],
				message: `Wallet funding of NGN ${numberWithCommas(mainAmount)} ${
					description || ""
				}`,
			});

			await newNotification?.save();
			req.user = userFind;

			await referralSystem(
				req,
				res,
				usecase,
				mainAmount,
				"paymentpoint",
				"wallet"
			);

			if (walletId?.pending_deficit > 0)
				AccountLinkingDebit(req, res, walletId?.pending_deficit, "pender");
		}

		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};