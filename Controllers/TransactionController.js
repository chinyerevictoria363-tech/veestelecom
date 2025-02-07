import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	// APIfeatures,
	ErrorResponse,
	// pagination,
	numberWithCommas,
	getUniquePasscode,
} from "../Middlewares/ClassExports.cjs";
import DataPlanModel from "../Models/DataBundleModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import UserModel from "../Models/UserModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import axios from "axios";
import moment from "moment";
import { client } from "../Server.js";
import ApikeyModel from "../Models/ApikeyModel.js";
import WebhookModel from "../Models/WebhookModel.js";
import crypto from "crypto";
import CgHistoryModel from "../Models/CgHistoryModel.js";
import CgBalanceModel from "../Models/CgBalanceModel.js";
import { Paginator } from "../Middlewares/Paginator.js";

export const getCachedProduct = async (req, res, next) => {
	try {
		let findCheck = client.get(
			`${req?.method}${req?.originalUrl}${req?.user?._id}`
		);

		if (findCheck) return res.json(findCheck);

		next();
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			data: [{ msg: `Server: ${error.message}`, path: "server" }],
		});
	}
};

export const getCachedProductGeneral = async (req, res, next) => {
	try {
		let findCheck = client.get(`${req?.method}${req?.originalUrl}`);

		if (findCheck) return res.json(findCheck);

		next();
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			data: [{ msg: `Server: ${error.message}`, path: "server" }],
		});
	}
};

export const WebhookLink = async (req, res) => {
	try {
		let { event, data } = req?.body;

		res.json({ msg: "Viola", data: { event, data } });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getTransactions = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let {
			type,
			user,
			search,
			streamline,
			admin,
			allCases,
			category,
			network,
			status,
			caseType,
			startDate,
			endDate,
			channel,
			authorizer,
		} = req?.query;

		let find = {
			domain: req?.userDomain,
			// channel:{$nin:["auto-buy"]}
		};

		let typeArr = [
			"all",
			"cables",
			"electricity",
			"data",
			"airtime",
			"education",
			"biz",
			"airtime_pin",
			"bulk_sms",
			"verify",
		];

		if (!typeArr?.includes(type))
			return ErrorResponse(res, 404, "Transaction type not found");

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
			} else if (streamline) {
				if (
					streamline === "day" ||
					streamline === "month" ||
					streamline === "week"
				) {
					let today = moment().utcOffset("+0100");
					let date = today
						.startOf(streamline)
						// .subtract(1, "hours")
						.toISOString();

					find = {
						...find,
						createdAt: {
							$gte: date,
						},
					};
				}
			}
		} else if (streamline) {
			if (
				streamline === "day" ||
				streamline === "month" ||
				streamline === "week"
			) {
				let today = moment().utcOffset("+0100");
				let date = today
					.startOf(streamline)
					// .subtract(1, "hours")
					.toISOString();

				find = {
					...find,
					createdAt: {
						$gte: date,
					},
				};
			}
		}

		if (type && type === "all") {
			if (!req?.user?.isAdmin || admin) {
				find = { ...find, user: req?.user?._id };
				req.query = {
					...req?.query,
					limit: req?.query?.limit ? req?.query?.limit : 100,
				};
			}
			if (req?.user?.isAdmin && !admin) {
				req.query = {
					...req?.query,
					limit: req?.query?.limit ? req?.query?.limit : 200,
				};
			}
			if (req?.user?.isAdmin && !["webadmin"]?.includes(req?.userAuth)) {
				find = { ...find, user: req?.user?._id };
			}
			if (!req?.user?.isAdmin) {
				find = { ...find, user: req?.user?._id };
			}
		} else {
			find = { ...find, user: req?.user?._id };
			req.query = {
				...req?.query,
				limit: req?.query?.limit ? req?.query?.limit : 100,
			};
			if (allCases && req?.user?.isAdmin) delete find.user;
		}

		if (type && type !== "all") {
			if (!user) {
				find = { ...find, type };
			} else {
				let checkId = isValidObjectId(user);

				if (!checkId) return ErrorResponse(res, 404, "User not found", "user");
				let checkUser = await UserModel.findById(user);
				if (!checkUser)
					return ErrorResponse(res, 404, "User not found", "user");
				find = { ...find, user };
			}
		}

		if (category && category?.length > 0)
			find = {
				...find,
				transactionType: category,
			};
		if (caseType && caseType?.length > 0)
			find = {
				...find,
				type: caseType,
			};
		if (channel && channel?.length > 0)
			find = {
				...find,
				channel,
			};
		if (network && network?.length > 0)
			find = {
				...find,
				"properties.network": network,
			};
		if (status && Number(status))
			find = {
				...find,
				code: Number(status),
			};

		if (search && search?.length > 0) {
			let find2 = [
				{
					item_id: search,
				},
				{
					description: search,
				},
				{
					"properties.phone": search,
				},
				{
					"properties.meterNo": search,
				},
				{
					"properties.name": search,
				},
				{
					"properties.smartCardNo": search,
				},
			];
			find = {
				...find,
				$or: req?.user?.isAdmin
					? [
							...find2,
							{
								provider: search,
							},
							{
								reference: search,
							},
					  ]
					: [...find2],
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

		// let features = new APIfeatures(
		// 	TransactionModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let data = await features.query
		// 	.populate(
		// 		req?.user?.isAdmin && req?.userAuth === "admin"
		// 			? "user authorizer"
		// 			: "user",
		// 		"firstName lastName email telephone privilege"
		// 	)
		// 	.populate("commission", "amount")
		// 	.select(`${req?.user?.isAdmin ? "" : "-profit"}`);

		// let totalData = await TransactionModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalData,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data?.length
		// );

		let paginator = await Paginator(TransactionModel, find, {
			...req?.query,
			select: `${req?.user?.isAdmin ? "" : "-profit"}`,
			populate: [
				{ path: "commission", select: "amount" },
				,
				{
					path:
						req?.user?.isAdmin && req?.userAuth === "webadmin"
							? "user authorizer"
							: "user",
					select: "firstName lastName email telephone privilege",
				},
			],
			sort: "-createdAt",
		});
		let main = {
			msg: `${type} transaction successfully retrieved`,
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

export const getDataTransactions = async (req, res) => {
	try {
		let find = { domain: req?.userDomain },
			{
				type,
				search,
				streamline,
				category,
				network,
				status,
				caseType,
				startDate,
				endDate,
			} = req.query;

		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 200,
		};

		if (type === "all") {
			find = { ...find, user: req?.user?._id };
		} else {
			find = { ...find, type: "data", status: true, code: 200 };
		}

		if (category && category?.length > 0)
			find = {
				...find,
				transactionType: category,
			};
		if (caseType && caseType?.length > 0)
			find = {
				...find,
				type: caseType,
			};
		if (network && network?.length > 0)
			find = {
				...find,
				"properties.network": network,
			};
		if (status && Number(status))
			find = {
				...find,
				code: Number(status),
			};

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
			} else if (streamline) {
				if (
					streamline === "day" ||
					streamline === "month" ||
					streamline === "week"
				) {
					let today = moment().utcOffset("+0100");
					let date = today
						.startOf(streamline)
						// .subtract(1, "hours")
						.toISOString();

					find = {
						...find,
						createdAt: {
							$gte: date,
						},
					};
				}
			}
		} else if (streamline) {
			if (
				streamline === "day" ||
				streamline === "month" ||
				streamline === "week"
			) {
				let today = moment().utcOffset("+0100");
				let date = today
					.startOf(streamline)
					// .subtract(1, "hours")
					.toISOString();

				find = {
					...find,
					createdAt: {
						$gte: date,
					},
				};
			}
		}

		if (search && search?.length > 0) {
			let find2 = [
				{
					item_id: search,
				},
				{
					description: search,
				},
				{
					"properties.phone": search,
				},
				{
					"properties.meterNo": search,
				},
				{
					"properties.smartCardNo": search,
				},
			];
			find = {
				...find,
				$or: req?.user?.isAdmin
					? [
							...find2,
							{
								provider: search,
							},
							{
								reference: search,
							},
					  ]
					: [...find2],
			};
		}

		// let features = new APIfeatures(
		// 	TransactionModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let data = await features.query
		// 	.populate("user", "firstName lastName email telephone privilege")
		// 	.populate("commission", "amount")
		// 	.select(`${req?.user?.isAdmin ? "" : "-profit"}`);

		// let totalData = await TransactionModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalData,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	data?.length
		// );

		let paginator = await Paginator(TransactionModel, find, {
			...req?.query,
			select: `${req?.user?.isAdmin ? "" : "-profit"}`,
			populate: [
				{ path: "commission", select: "amount" },
				,
				{
					path:
						req?.user?.isAdmin && req?.userAuth === "webadmin"
							? "user authorizer"
							: "user",
					select: "firstName lastName email telephone privilege",
				},
			],
			sort: "-createdAt",
		});

		let main = {
			msg: `${
				type === "all" ? "" : "Data profit"
			} transaction successfully retrieved`,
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

export const addUserTransaction = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		var {
			category,
			user,
			network,
			amount,
			phone,
			type,
			smartCardNo,
			productsCode,
			packagename,
			disco,
			phoneNumber,
			meterNo,
			planId,
			reference,
			numberOfPin,
			token,
			unit,
		} = req?.body;

		var categoryArr = ["airtime", "data", "cables", "electricity", "education"];

		if (!categoryArr?.includes(category))
			return ErrorResponse(res, 400, "", "", [
				{
					msg: "Category type not valid",
					param: "category",
					suggestions: categoryArr,
				},
			]);

		let checkId = isValidObjectId(user);
		if (!checkId) return ErrorResponse(res, 400, "User not valid", "user");

		let userCheck = await UserModel.findById(user),
			errArr = [];

		if (!userCheck) return ErrorResponse(res, 400, "User not found", "user");

		let usecase = await UseCaseModel.find();

		if (category === categoryArr[0]) {
			if (!network) errArr.push({ msg: "Network required", param: "network" });
			if (!reference)
				errArr.push({ msg: "Reference required", param: "network" });
			if (!phone)
				errArr.push({ msg: "Phone number required", param: "network" });
			if (!amount) errArr.push({ msg: "Amount required", param: "network" });
			if (Number(amount) <= 0)
				errArr.push({
					msg: "Invalid amount, kindle double check",
					param: "amount",
				});

			if (usecase?.[0]?.airtimeMini > Number(amount))
				errArr.push({
					msg: `Minimum amount that can be initiated is NGN ${numberWithCommas(
						Number(usecase?.[0]?.airtimeMini).toFixed(2)
					)}`,
					param: "airtimeMini",
				});
			if (usecase?.[0]?.airtimeMax < Number(amount))
				errArr.push({
					msg: `Maximum amount that can be initiated is NGN ${numberWithCommas(
						Number(usecase?.[0]?.airtimeMax).toFixed(2)
					)}`,
					param: "airtimeMax",
				});
		}
		if (category === categoryArr[1]) {
			if (!reference)
				errArr.push({ msg: "Reference required", param: "network" });
			if (!network) errArr.push({ msg: "Network required", param: "network" });
			if (!phone)
				errArr.push({ msg: "Phone number required", param: "network" });
			if (!planId) errArr.push({ msg: "Plan required", param: "planId" });
		}
		if (category === categoryArr[2]) {
			if (!type) errArr.push({ msg: "Cable type required", param: "type" });
			if (!smartCardNo)
				errArr.push({
					msg: "Smart card Number required",
					param: "smartCardNo",
				});
			if (type?.toUpperCase() !== "STARTIMES") {
				if (!productsCode)
					errArr.push({ msg: "Product code required", param: "productsCode" });
				if (!packagename)
					errArr.push({ msg: "Package name required", param: "packagename" });
			} else {
				if (!amount) errArr.push({ msg: "Amount required", param: "amount" });
				if (Number(amount) <= 0)
					errArr.push({
						msg: "Invalid amount, kindle double check",
						param: "amount",
					});
			}
			if (!reference)
				errArr.push({ msg: "Reference required", param: "network" });
		}
		if (category === categoryArr[3]) {
			if (!type)
				errArr.push({ msg: "Electricity type required", param: "type" });
			if (!meterNo)
				errArr.push({
					msg: "Meter Number required",
					param: "meterNo",
				});
			if (!disco) errArr.push({ msg: "Disco code required", param: "disco" });
			if (!phoneNumber)
				errArr.push({ msg: "Phone number required", param: "phoneNumber" });
			if (!token)
				errArr.push({ msg: "Electricty token required", param: "phoneNumber" });
			if (!unit)
				errArr.push({ msg: "Electricty unit required", param: "phoneNumber" });
			if (!reference)
				errArr.push({ msg: "Reference required", param: "network" });
			if (!amount) errArr.push({ msg: "Amount required", param: "network" });
			if (Number(amount) <= 0)
				errArr.push({
					msg: "Invalid amount, kindle double check",
					param: "amount",
				});
		}
		if (category === categoryArr[4]) {
			if (!type)
				errArr.push({ msg: "Education type required", param: "amount" });
			if (!numberOfPin)
				errArr.push({ msg: "Number of Pin required", param: "numberOfPin" });
		}

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		var wallet = await WalletModel.findOne({ user }),
			message;

		if (category === categoryArr[0]) {
			try {
				var res1 = await axios.get(`/api/v1/get/networks`, {
					baseURL: process?.env?.HONOURWORLD_API_ENDPOINT,
					headers: {
						Authorization: `Bearer ${process.env.HONOURWORLD_API_KEY}`,
					},
				});
			} catch (error) {
				console.log({ errorAPI: error.response?.data });
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				return ErrorResponse(
					res,
					400,
					er === "Server Error"
						? "Service currently unavailable, try again later"
						: er,
					"honourworld"
				);
			}
			// console.log({ res1: res1?.data });
			let newNetwork = await res1?.data?.message
				?.split(",")
				?.map(item => item?.trim());
			let findThis = newNetwork?.find(item => item === network);

			if (!findThis)
				return ErrorResponse(res, 400, "Network Plan not found", "network");

			try {
				var item_id = await getSerialNo(res, TransactionModel, "TN|A", {
					user,
					type: "airtime",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}

			var newTransaction = new TransactionModel({
				item_id,
				user,
				type: "airtime",
				properties: {
					network,
					amount,
					phone,
					resData: {
						code: 200,
						reference,
						message: "successful",
					},
				},
				reference: reference ? reference : getUniquePasscode(10),
				statusText: "success",
				description: `${network} airtime purchase of NGN ${amount} for ${phone} admin input`,
				amount,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(amount),
				case: "manual",
			});
			newTransaction?.save();

			try {
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user,
					title: "wallet",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(amount),
				usage: "airtime",
				description: "airtime purchase admin input",
				amount,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				case: "manual",
			});

			await newHistory?.save();

			let update =
				req?.userDomain === "test"
					? {
							test_available: Number(wallet?.test_available) - Number(amount),
					  }
					: {
							available: Number(wallet?.available) - Number(amount),
					  };
			await WalletModel.findOneAndUpdate({ user }, update);
			message = `Airtime purchase NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} for ${phone} successful`;
		}

		if (category === categoryArr[1]) {
			try {
				var res1 = await axios.get(`/api/v1/get/data/plans`, {
					baseURL: process?.env?.HONOURWORLD_API_ENDPOINT,
					headers: {
						Authorization: `Bearer ${process.env.HONOURWORLD_API_KEY}`,
					},
				});
			} catch (error) {
				console.log({ errorAPI: error.response?.data });
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				return ErrorResponse(
					res,
					400,
					er === "Server Error"
						? "Service currently unavailable, try again later"
						: er,
					"honourworld"
				);
			}
			// console.log({ res1: res1?.data });
			let findThis = res1?.data?.find(
				item =>
					item?.network === network && Number(item?.planId) === Number(planId)
			);

			if (!findThis) return ErrorResponse(res, 400, "Data Plan not found(1)");
			var findData = await DataPlanModel.findOne({ network, planId });
			if (!findData) return ErrorResponse(res, 400, "Data Plan not found(2)");

			try {
				var item_id = await getSerialNo(res, TransactionModel, "TN|D", {
					user,
					type: "data",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var factorPrice = findData?.price;

			if (
				userCheck?.privilege === "standalone" &&
				Number(findData?.standalonePrice) > 0
			)
				factorPrice = Number(findData?.standalonePrice);
			if (
				userCheck?.privilege === "reseller" &&
				Number(findData?.resellerPrice) > 0
			)
				factorPrice = Number(findData?.resellerPrice);
			if (
				userCheck?.privilege === "topuser" &&
				Number(findData?.topuserPrice) > 0
			)
				factorPrice = Number(findData?.topuserPrice);
			// if (userCheck?.isAdmin) factorPrice = Number(findThis?.price);

			var newTransaction = new TransactionModel({
				item_id,
				user,
				type: "data",
				properties: {
					phone,
					network,
					planId,
					amount: factorPrice,
					resData: {
						code: 200,
						reference,
						message: "successful",
					},
				},
				amount: factorPrice,
				reference: reference ? reference : getUniquePasscode(10),
				statusText: "success",
				description: `${network} Data purchase of NGN ${factorPrice} for ${phone} | ${findThis?.validity} | ${findThis?.allowance} admin input`,
				profit: Number(factorPrice) - Number(findThis?.price),
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(factorPrice),
				case: "manual",
			});
			newTransaction?.save();
			try {
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user,
					title: "wallet",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(factorPrice),
				amount: factorPrice,
				description: `${network} ${findThis?.allowance} Data purchase admin input`,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				usage: "data",
				case: "manual",
			});

			await newHistory?.save();

			let update =
				req?.userDomain === "test"
					? {
							test_available: Number(wallet?.test_available) - Number(amount),
					  }
					: {
							available: Number(wallet?.available) - Number(factorPrice),
					  };

			await WalletModel.findOneAndUpdate({ user }, update);

			message = `${network} Data purchase NGN ${numberWithCommas(
				Number(factorPrice).toFixed(2)
			)} for ${phone} | ${findThis?.validity} | ${
				findThis?.allowance
			} successful`;
		}

		if (category === categoryArr[2]) {
			if (type?.toUpperCase() !== "STARTIMES") {
				try {
					var res1 = await axios.get(`/api/v1/fetch/packages`, {
						baseURL: process?.env?.HONOURWORLD_API_ENDPOINT,
						headers: {
							Authorization: `Bearer ${process.env.HONOURWORLD_API_KEY}`,
						},
					});
				} catch (error) {
					console.log({ errorAPI: error.response?.data });
					let er = error?.response?.data?.message
						? error?.response?.data?.message
						: error?.message;
					return ErrorResponse(
						res,
						400,
						er === "Server Error"
							? "Service currently unavailable, try again later"
							: er,
						"honourworld"
					);
				}
				let dataFind;
				for (let i = 0; i < res1?.data?.length; i++) {
					if (
						res1?.data?.[i]?.[0]?.name
							?.toLowerCase()
							?.includes(type?.toLowerCase())
					) {
						dataFind = res1?.data?.[i];
					}
					// console.log({ i: res1?.data?.[i] }, i);
				}
				var findThis = dataFind?.find(
					item => item?.name === packagename && item?.code === productsCode
				);

				if (!findThis)
					return ErrorResponse(res, 400, "Cable Plan not found", "cables");
			}
			try {
				var item_id = await getSerialNo(res, TransactionModel, "TN|C", {
					user,
					type: "cables",
				});

				var newTransaction = new TransactionModel({
					item_id,
					user,
					type: "cables",
					properties: {
						type,
						smartCardNo,
						amount:
							type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount,
						productsCode,
						packagename,
						resData: {
							code: 200,
							reference,
							message: "successful",
						},
					},
					amount:
						type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount,
					reference: reference ? reference : getUniquePasscode(10),
					statusText: "success",
					description: `${type} cable purchase of NGN ${
						type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
					} ${
						type?.toUpperCase() !== "STARTIMES" ? `of ${packagename}` : ""
					} for ${smartCardNo} admin input`,
					channel: req?.userAuth,
					domain: req?.userDomain,
					prevBalance:
						req?.userDomain === "test"
							? wallet?.test_available
							: wallet?.available,
					balance:
						req?.userDomain === "test"
							? wallet?.test_available
							: Number(wallet?.available) -
							  Number(
									type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
							  ),
					case: "manual",
				});
				newTransaction?.save();

				try {
					var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
						user,
						title: "wallet",
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message, "model");
				}

				var newHistory = new WalletHistory({
					transaction: newTransaction?._id,
					user,
					prevBalance:
						req?.userDomain === "test"
							? wallet?.test_available
							: wallet?.available,
					balance:
						req?.userDomain === "test"
							? wallet?.test_available
							: Number(wallet?.available) -
							  Number(
									type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
							  ),
					usage: "cables",
					description: `${packagename} admin input`,
					amount:
						type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount,
					item_id: wallet_item_id,
					channel: req?.userAuth,
					domain: req?.userDomain,
					case: "manual",
				});

				await newHistory?.save();
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}

			let update =
				req?.userDomain === "test"
					? {
							test_available:
								Number(wallet?.test_available) -
								Number(
									type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
								),
					  }
					: {
							available:
								Number(wallet?.available) -
								Number(
									type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
								),
					  };

			await WalletModel.findOneAndUpdate({ user }, update);
			message = `Cables purchase NGN ${numberWithCommas(
				Number(
					type?.toUpperCase() !== "STARTIMES" ? findThis?.price : amount
				).toFixed(2)
			)} ${
				type?.toUpperCase() !== "STARTIMES" ? `of ${packagename}` : ""
			} to ${smartCardNo} successful`;
		}

		if (category === categoryArr[3]) {
			try {
				var res1 = await axios.get(`/api/v1/disco/types`, {
					baseURL: process?.env?.HONOURWORLD_API_ENDPOINT,
					headers: {
						Authorization: `Bearer ${process.env.HONOURWORLD_API_KEY}`,
					},
				});
			} catch (error) {
				console.log({ errorAPI: error.response?.data });
				let er = error?.response?.data?.message
					? error?.response?.data?.message
					: error?.message;
				return ErrorResponse(
					res,
					400,
					er === "Server Error"
						? "Service currently unavailable, try again later"
						: er,
					"honourworld"
				);
			}
			let findThis = res1?.data?.find(item => item?.includes(disco));

			if (!findThis)
				return ErrorResponse(res, 400, "Electricity Plan not found");

			try {
				var item_id = await getSerialNo(res, TransactionModel, "TN|E", {
					user,
					type: "electricity",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newTransaction = new TransactionModel({
				item_id,
				user,
				type: "electricity",
				properties: {
					type,
					disco,
					phoneNumber,
					amount,
					meterNo,
					resData: {
						token,
						unit,
						code: 200,
						reference,
						message: "successful",
					},
				},
				amount,
				reference: reference ? reference : getUniquePasscode(10),
				statusText: "success",
				description: `${disco} ${type?.toLowerCase()} electricity purchase of NGN ${amount} for ${meterNo} admin input`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(amount),
				case: "manual",
			});
			newTransaction?.save();

			try {
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user,
					title: "wallet",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message);
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(amount),
				usage: "electricity",
				description: `${disco} electricity purchase admin input`,
				amount,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				case: "manual",
			});

			await newHistory?.save();

			let update =
				req?.userDomain === "test"
					? {
							test_available: Number(wallet?.test_available) - Number(amount),
					  }
					: {
							available: Number(wallet?.available) - Number(amount),
					  };

			await WalletModel.findOneAndUpdate({ user }, update);

			message = `${disco} ${type?.toLowerCase()} electricty purchase NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} for ${meterNo} successful`;
		}

		if (category === categoryArr[4]) {
			if (Number(numberOfPin) <= 0)
				return ErrorResponse(
					res,
					400,
					"Invalid number of pin(s), kindly double check",
					"numberOfPin"
				);

			let checkId = isValidObjectId(type);
			if (!checkId) return ErrorResponse(res, 400, "Education Plan not found");

			let findThisIn = await EducationPlanModel.findOne({
				_id: type,
				domain: req?.userDomain,
			});

			if (!findThisIn)
				return ErrorResponse(res, 400, "Education Plan not found");
			if (findThisIn?.enabler !== "enable")
				return ErrorResponse(
					res,
					400,
					"This service is currently not available, please try again later",
					"education"
				);

			var findData = await EducationPinModel.find({
					type,
					isBought: false,
					domain: req?.userDomain,
				}),
				newData = findData?.slice(0, Number(numberOfPin)),
				amount =
					req?.user?.privilege === "user"
						? Number(findThisIn?.price)
						: req?.user?.privilege === "standalone" &&
						  findThisIn?.standalone_price
						? Number(findThisIn?.standalone_price)
						: findThisIn?.reseller_price
						? Number(findThisIn?.reseller_price)
						: Number(findThisIn?.price),
				mainAmount = amount * Number(numberOfPin);
			var wallet = await WalletModel.findOne({ user });

			try {
				var item_id = await getSerialNo(res, TransactionModel, "TN|E", {
					user,
					type: "education",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}
			let resBuy;
			try {
				if (Number(numberOfPin) > findData?.length)
					return ErrorResponse(res, 400, "", "", [
						{
							msg: req?.user?.isAdmin
								? `Insuffient exam pin: ${findData?.length} available`
								: "Service currently not available, please try again later",
							param: "numberOfPin",
						},
					]);

				resBuy = {
					data: {
						code: 200,
						reference: `EDUCATION|${findThisIn?.type?.toUpperCase()}|${getUniquePasscode(
							15
						)?.toUpperCase()}`,
						message: "Payment successful",
						pin: [...newData?.map(item => item?.pin)],
					},
				};
				console.log({ education: resBuy?.data });
			} catch (error) {
				let resErr = error.response?.data;
				console.log({ errorAPI: resErr }, "education");
				let er = resErr?.message ? resErr?.message : error?.message;
				return ErrorResponse(
					res,
					400,
					er === "Server Error"
						? "Service currently unavailable, try again later"
						: er,
					"honourworld"
				);
			}

			var newTransaction = new TransactionModel({
				item_id,
				user,
				type: "education",
				properties: {
					amount,
					numberOfPin,
					mainAmount,
					resData: resBuy?.data,
					type: findThisIn?.type,
					pin: resBuy?.data?.pin,
				},
				amount: mainAmount,
				reference: reference ? reference : getUniquePasscode(10),
				statusText: "success",
				description: `${findThisIn?.type} education purchase NGN ${amount} for ${numberOfPin} pin(s) admin input`,
				domain: req?.userDomain,
				channel: req?.userAuth,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(mainAmount),
				case: "manual",
			});
			newTransaction?.save();

			try {
				var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
					user,
					title: "wallet",
				});
			} catch (error) {
				console.log({ error: error.message });
				return ErrorResponse(res, 400, error.message, "model");
			}

			var newHistory = new WalletHistory({
				transaction: newTransaction?._id,
				user,
				prevBalance:
					req?.userDomain === "test"
						? wallet?.test_available
						: wallet?.available,
				balance:
					req?.userDomain === "test"
						? wallet?.test_available
						: Number(wallet?.available) - Number(mainAmount),
				usage: "education",
				description: "education purchase admin input",
				amount: mainAmount,
				item_id: wallet_item_id,
				domain: req?.userDomain,
				channel: req?.userAuth,
				case: "manual",
			});

			await newHistory?.save();

			let update =
				req?.userDomain === "test"
					? {
							test_available:
								Number(wallet?.test_available) - Number(mainAmount),
					  }
					: {
							available: Number(wallet?.available) - Number(mainAmount),
					  };

			await WalletModel.findOneAndUpdate({ user }, update);

			message = `Education purchase NGN ${numberWithCommas(
				Number(amount).toFixed(2)
			)} for ${numberOfPin} pin(s) successful`;
		}

		let sendTrans = await TransactionModel.findById(newTransaction?._id)
			.populate("user", "firstName lastName email telephone")
			.select(`${req?.user?.isAdmin ? "" : "-profit"}`);

		res.json({
			msg: message,
			data: sendTrans,
		});
	} catch (error) {
		console.log(error.message);
		if (newTransaction)
			await TransactionModel.findByIdAndDelete(newTransaction?._id);
		if (newHistory) {
			await WalletHistory.findByIdAndDelete(newHistory?._id);
			let update;
			if (category === categoryArr[0]) {
				update =
					req?.userDomain === "test"
						? {
								test_available: Number(wallet?.test_available) + Number(amount),
						  }
						: {
								available: Number(wallet?.available) - Number(amount),
						  };
			}

			if (category === categoryArr[1]) {
				update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(wallet?.test_available) + Number(factorPrice),
						  }
						: {
								available: Number(wallet?.available) - Number(factorPrice),
						  };
			}

			if (category === categoryArr[2]) {
				update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(wallet?.test_available) +
									Number(
										type?.toUpperCase() !== "STARTIMES"
											? findThis?.price
											: amount
									),
						  }
						: {
								available:
									Number(wallet?.available) -
									Number(
										type?.toUpperCase() !== "STARTIMES"
											? findThis?.price
											: amount
									),
						  };
			}

			if (category === categoryArr[3]) {
				update =
					req?.userDomain === "test"
						? {
								test_available: Number(wallet?.test_available) + Number(amount),
						  }
						: {
								available: Number(wallet?.available) - Number(amount),
						  };
			}

			if (category === categoryArr[4]) {
				update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(wallet?.test_available) + Number(mainAmount),
						  }
						: {
								available: Number(wallet?.available) - Number(mainAmount),
						  };
			}
			await WalletModel.findOneAndUpdate({ user }, update);
		}
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Transaction not found");

		let findTrans = await TransactionModel.findById(id);

		if (!findTrans)
			return ErrorResponse(res, 404, "Transaction not found", "id");

		if (req?.user?.isAdmin)
			if (findTrans?.user?.toString() === req?.user?._id?.toString())
				return ErrorResponse(
					res,
					400,
					"Transaction not found for user transaction",
					"id"
				);

		if (findTrans?.status) {
			if (req?.user?.isAdmin)
				return ErrorResponse(
					res,
					404,
					"Transaction was a successful transaction and therefore cannot be deleted",
					"status"
				);
			if (findTrans?.code === 200)
				return ErrorResponse(
					res,
					404,
					"Transaction was a successful transaction and therefore cannot be deleted",
					"status"
				);
		}

		if (findTrans?.status)
			if (!findTrans?.properties?.resData || findTrans?.code === 400) {
				let findWallet = await WalletModel.findOne({ user: findTrans?.user });

				let findWallHistory = await WalletHistory.findOne({
					transaction: findTrans?._id,
				});

				try {
					var item_id = await getSerialNo(res, WalletHistory, "WH|R", {
						user: findWallHistory?.user,
						type: findWallHistory?.title,
					});
				} catch (error) {
					console.log({ error: error.message });
					return ErrorResponse(res, 400, error.message, "model");
				}
				var reverseHistory = new WalletHistory({
					user: findTrans?.user,
					amount: findWallHistory?.amount,
					item_id,
					domain: req?.userDomain,
					channel: req?.userAuth,
					usage: findWallHistory?.usage,
					description: `Reversal ${findWallHistory?.description}`,
					prevBalance: findWallet?.balance,
					balance:
						Number(
							req?.userDomain === "test"
								? findWallet?.test_available
								: findWallet?.available
						) + Number(findWallHistory?.amount),
					type: "credit",
				});
				await reverseHistory?.save();

				let update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(findWallet?.test_available) +
									Number(findTrans?.amount),
						  }
						: {
								available:
									Number(findWallet?.available) + Number(findTrans?.amount),
						  };

				await WalletModel.findOneAndUpdate({ user: findTrans?.user }, update, {
					new: true,
				});
			}

		await TransactionModel.findByIdAndDelete(findTrans?._id);

		await WalletHistory.findOneAndDelete({ transaction: findTrans?._id });

		res.json({
			msg: `Transaction, ${findTrans?.description} deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteMultipleTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.body;

		if (!Array.isArray(id))
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		if (id?.length === 0)
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		for (let i = 0; i < id.length; i++) {
			let checkId = isValidObjectId(id?.[i]);

			if (checkId) {
				let findTrans = await TransactionModel.findById(id?.[i]);

				if (
					findTrans?.user?.toString() === req?.user?._id?.toString() ||
					req?.user?.isAdmin
				)
					if (findTrans) {
						if (findTrans?.status)
							if (req?.user?.isAdmin)
								if (
									!findTrans?.properties?.resData ||
									findTrans?.code === 400
								) {
									let findWallet = await WalletModel.findOne({
										user: findTrans?.user,
									});

									let findWallHistory = await WalletHistory.findOne({
										transaction: findTrans?._id,
									});

									try {
										var item_id = await getSerialNo(
											res,
											TransactionModel,
											"TN|R",
											{
												user: findTrans?.user,
												type: findTrans?.type,
											}
										);
									} catch (error) {
										console.log({ error: error.message });
										return ErrorResponse(res, 400, error.message, "model");
									}

									let reverseHistory = new WalletHistory({
										...findWallHistory,
										description: `Reversal ${findWallHistory?.description}`,
										prevBalance: findWallHistory?.balance,
										balance:
											Number(findWallHistory?.balance) +
											Number(findWallHistory?.amount),
										item_id,
										type: "credit",
									});
									await reverseHistory?.save();

									let update =
										req?.userDomain === "test"
											? {
													test_available:
														Number(findWallet?.test_available) +
														Number(findTrans?.amount),
											  }
											: {
													available:
														Number(findWallet?.available) +
														Number(findTrans?.amount),
											  };

									await WalletModel.findOneAndUpdate(
										{ user: findTrans?.user },
										update,
										{
											new: true,
										}
									);
								}
						if (!findTrans?.properties?.resData || findTrans?.code !== 200) {
							await TransactionModel.findByIdAndDelete(findTrans?._id);

							await WalletHistory.findOneAndDelete({
								transaction: findTrans?._id,
							});
						}
					}
			}
		}

		res.json({
			msg: `Transaction deleted successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const failTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Transaction not found");

		let findTrans = await TransactionModel.findById(id);

		if (!findTrans)
			return ErrorResponse(res, 404, "Transaction not found", "id");

		if (!req?.user?.isAdmin)
			if (findTrans?.user?.toString() === req?.user?._id?.toString())
				return ErrorResponse(
					res,
					400,
					"Transaction not found for user transaction",
					"id"
				);

		if (!findTrans?.status) {
			if (findTrans?.code === 300)
				return ErrorResponse(
					res,
					404,
					"Transaction was not a successful transaction",
					"status"
				);
		}
		if (findTrans?.code !== 400)
			return ErrorResponse(
				res,
				404,
				"Transaction was not a pending transaction",
				"status"
			);

		if (findTrans?.code === 400) {
			if (
				moment
					.duration(moment(findTrans?.createdAt).diff(moment("01-08-2024")))
					.asDays() <= 0
			) {
				await TransactionModel.findByIdAndUpdate(
					findTrans?._id,
					{
						statusText: "failed",
						properties: {
							...findTrans?.properties,
							resData: {
								...findTrans?.properties?.resData,
								code: 300,
							},
						},
						code: 300,
						authorizer: req?.user?._id,
					},
					{ new: true }
				);
			} else {
				if (findTrans?.walletType === "MAIN_WALLET") {
					let findWallet = await WalletModel.findOne({ user: findTrans?.user });

					let findWallHistory = await WalletHistory.findOne({
						transaction: findTrans?._id,
					});

					await WalletHistory.findByIdAndUpdate(
						findWallHistory?._id,
						{
							prevBalance: Number(findWallet?.available),
							balance:
								Number(findWallet?.available) + Number(findTrans?.amount),
							case: "manual",
							type: "credit",
							authorizer: req?.user?._id,
						},
						{ new: true }
					);

					await TransactionModel.findByIdAndUpdate(
						findTrans?._id,
						{
							balance:
								Number(findWallet?.available) + Number(findTrans?.amount),
							prevBalance: Number(findWallet?.available),
							description: `${findTrans?.description || ""}     Reversal`,
							status: false,
							statusText: "failed",
							properties: {
								...findTrans?.properties,
								resData: {
									...findTrans?.properties?.resData,
									code: 300,
								},
							},
							case: "manual",
							code: 300,
							authorizer: req?.user?._id,
						},
						{ new: true }
					);

					let update =
						req?.userDomain === "test"
							? {
									test_available:
										Number(findWallet?.test_available) +
										Number(findTrans?.amount),
							  }
							: {
									available:
										Number(findWallet?.available) + Number(findTrans?.amount),
							  };

					await WalletModel.findOneAndUpdate(
						{ user: findTrans?.user },
						update,
						{
							new: true,
						}
					);
				} else {
					var findCg = await CgBalanceModel.find({ user: findTrans?.user });
					var findCgWallet = findCg.find(
						item => item?.category?.categoryId === findTrans?.transactionType
					);

					let update1 = {
						volume: Number(findCgWallet?.volume) + Number(findTrans?.volume),
					};

					await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
						new: true,
					});

					await TransactionModel.findByIdAndUpdate(
						findTrans?._id,
						{
							description: `${findTrans?.description || ""}   Reversal`,
							status: false,
							statusText: "failed",
							properties: {
								...findTrans?.properties,
								resData: {
									...findTrans?.properties?.resData,
									code: 300,
								},
							},
							case: "manual",
							code: 300,
							prevBalance: Number(findCgWallet?.volume),
							balance: Number(findCgWallet?.volume) + findTrans?.volume,
							authorizer: req?.user?._id,
						},
						{ new: true }
					);

					let today = moment(moment().subtract(2, "hours"));
					let date = today.toISOString();

					try {
						var wallet_item_id = await getSerialNo(
							res,
							CgHistoryModel,
							"CG|W",
							{
								user: findTrans?.user,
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

					var newHistory = new CgHistoryModel({
						transaction: findTrans?._id,
						user: findTrans?.user,
						prevBalance: findCgWallet?.volume,
						balance: findCgWallet?.volume + Number(findTrans?.volume),
						amount: findTrans?.volume,
						description: `${findTrans?.properties?.network} ${
							findTrans?.volume || ""
						} GB CG Data purchase Reversal`,
						item_id: wallet_item_id,
						domain: req?.userDomain,
						channel: req?.userAuth,
						deviceProperties: req?.deviceInfo,
						usage: "data",
						case: "manual",
						type: "credit",
						authorizer: req?.user?._id,
					});

					await newHistory.save();
				}
			}
			await manageWebhookCalls(findTrans?.user, findTrans?._id);
		}

		res.json({
			msg: `Transaction, ${findTrans?.description} failed successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const failedMultipleTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.body;

		if (!Array.isArray(id))
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		if (id?.length === 0)
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		for (let i = 0; i < id.length; i++) {
			let checkId = isValidObjectId(id?.[i]);

			if (checkId) {
				let findTrans = await TransactionModel.findById(id?.[i]);

				if (findTrans) {
					if (findTrans?.code === 400) {
						if (
							moment
								.duration(
									moment(findTrans?.createdAt).diff(moment("01-08-2024"))
								)
								.asDays() <= 0
						) {
							await TransactionModel.findByIdAndUpdate(
								findTrans?._id,
								{
									statusText: "failed",
									properties: {
										...findTrans?.properties,
										resData: {
											...findTrans?.properties?.resData,
											code: 300,
										},
									},
									code: 300,
									authorizer: req?.user?._id,
								},
								{ new: true }
							);
						} else {
							if (findTrans?.walletType === "MAIN_WALLET") {
								let findWallet = await WalletModel.findOne({
									user: findTrans?.user,
								});

								let findWallHistory = await WalletHistory.findOne({
									transaction: findTrans?._id,
								});

								await WalletHistory.findByIdAndUpdate(
									findWallHistory?._id,
									{
										prevBalance: Number(findWallet?.available),
										balance:
											Number(findWallet?.available) + Number(findTrans?.amount),
										case: "manual",
										type: "credit",
										authorizer: req?.user?._id,
									},
									{ new: true }
								);

								await TransactionModel.findByIdAndUpdate(
									findTrans?._id,
									{
										balance:
											Number(findWallet?.available) + Number(findTrans?.amount),
										prevBalance: Number(findWallet?.available),
										description: `${findWallet?.description || ""} Reversal`,
										status: false,
										statusText: "failed",
										properties: {
											...findTrans?.properties,
											resData: {
												...findTrans?.properties?.resData,
												code: 300,
											},
										},
										case: "manual",
										code: 300,
										authorizer: req?.user?._id,
									},
									{ new: true }
								);

								let update =
									req?.userDomain === "test"
										? {
												test_available:
													Number(findWallet?.test_available) +
													Number(findTrans?.amount),
										  }
										: {
												available:
													Number(findWallet?.available) +
													Number(findTrans?.amount),
										  };

								await WalletModel.findOneAndUpdate(
									{ user: findTrans?.user },
									update,
									{
										new: true,
									}
								);
							} else {
								var findCg = await CgBalanceModel.find({
									user: findTrans?.user,
								});
								var findCgWallet = findCg.find(
									item =>
										item?.category?.categoryId === findTrans?.transactionType
								);

								let update1 = {
									volume:
										Number(findCgWallet?.volume) + Number(findTrans?.volume),
								};

								await CgBalanceModel.findByIdAndUpdate(
									findCgWallet?._id,
									update1,
									{
										new: true,
									}
								);

								await TransactionModel.findByIdAndUpdate(
									findTrans?._id,
									{
										description: `${findTrans?.description || ""} Reversal`,
										statusText: "failed",
										properties: {
											...findTrans?.properties,
											resData: {
												...findTrans?.properties?.resData,
												code: 300,
											},
										},
										case: "manual",
										code: 300,
										prevBalance: Number(findCgWallet?.volume),
										balance: Number(findCgWallet?.volume) + findTrans?.volume,
										status: false,
										authorizer: req?.user?._id,
									},
									{ new: true }
								);

								let today = moment(moment().subtract(2, "hours"));
								let date = today.toISOString();

								try {
									var wallet_item_id = await getSerialNo(
										res,
										CgHistoryModel,
										"CG|W",
										{
											user: findTrans?.user,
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

								var newHistory = new CgHistoryModel({
									transaction: findTrans?._id,
									user: findTrans?.user,
									prevBalance: findCgWallet?.volume,
									balance: findCgWallet?.volume + Number(findTrans?.volume),
									amount: findTrans?.volume,
									description: `${findTrans?.properties?.network} ${
										findTrans?.volume || ""
									} GB CG Data purchase Reversal`,
									item_id: wallet_item_id,
									domain: req?.userDomain,
									channel: req?.userAuth,
									deviceProperties: req?.deviceInfo,
									usage: "data",
									case: "manual",
									type: "credit",
									authorizer: req?.user?._id,
								});

								await newHistory.save();
							}
						}
						await manageWebhookCalls(findTrans?.user, findTrans?._id);
					}
				}
			}
		}

		res.json({
			msg: `Transaction(s) failed successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const successTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId) return ErrorResponse(res, 400, "Transaction not found");

		let findTrans = await TransactionModel.findById(id);

		if (!findTrans)
			return ErrorResponse(res, 404, "Transaction not found", "id");

		if (!req?.user?.isAdmin)
			if (findTrans?.user?.toString() === req?.user?._id?.toString())
				return ErrorResponse(
					res,
					400,
					"Transaction not found for user transaction",
					"id"
				);

		if (findTrans?.status) {
			if (findTrans?.code === 200)
				return ErrorResponse(
					res,
					404,
					"Transaction was a successful transaction",
					"status"
				);
		}

		if (findTrans?.code !== 400)
			return ErrorResponse(
				res,
				404,
				"Transaction was not a pending transaction",
				"status"
			);

		if (findTrans?.code === 400) {
			if (
				moment
					.duration(moment(findTrans?.createdAt).diff(moment("01-08-2024")))
					.asDays() <= 0
			) {
				let findWallet = await WalletModel.findOne({ user: findTrans?.user });

				let findWallHistory = await WalletHistory.findOne({
					transaction: findTrans?._id,
				});

				await WalletHistory.findByIdAndUpdate(
					findWallHistory?._id,
					{
						prevBalance: Number(findWallet?.available),
						balance: Number(findWallet?.available) - Number(findTrans?.amount),
						case: "manual",
						authorizer: req?.user?._id,
					},
					{ new: true }
				);

				await TransactionModel.findByIdAndUpdate(
					findTrans?._id,
					{
						balance: Number(findWallet?.available) - Number(findTrans?.amount),
						prevBalance: Number(findWallet?.available),
						description: `Reversal ${findWallet?.description}`,
						status: true,
						statusText: "successful",
						properties: {
							...findTrans?.properties,
							resData: {
								...findTrans?.properties?.resData,
								code: 200,
							},
						},
						case: "manual",
						code: 200,
						authorizer: req?.user?._id,
					},
					{ new: true }
				);

				let update =
					req?.userDomain === "test"
						? {
								test_available:
									Number(findWallet?.test_available) -
									Number(findTrans?.amount),
						  }
						: {
								available:
									Number(findWallet?.available) - Number(findTrans?.amount),
						  };

				await WalletModel.findOneAndUpdate({ user: findTrans?.user }, update, {
					new: true,
				});
			} else {
				await TransactionModel.findByIdAndUpdate(
					findTrans?._id,
					{
						status: true,
						statusText: "successful",
						properties: {
							...findTrans?.properties,
							resData: {
								...findTrans?.properties?.resData,
								code: 200,
							},
						},
						case: "manual",
						code: 200,
						authorizer: req?.user?._id,
					},
					{ new: true }
				);
			}
			await manageWebhookCalls(findTrans?.user, findTrans?._id);
		}

		res.json({
			msg: `Transaction, ${findTrans?.description} validated successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const successMultipleTransaction = async (req, res) => {
	try {
		if (req?.userDomain === "test")
			return ErrorResponse(
				res,
				400,
				"This service is not available for test channel",
				"domain"
			);

		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.body;

		if (!Array.isArray(id))
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		if (id?.length === 0)
			return ErrorResponse(res, 404, "Transaction id(s) not found", "id");

		for (let i = 0; i < id.length; i++) {
			let checkId = isValidObjectId(id?.[i]);

			if (checkId) {
				let findTrans = await TransactionModel.findById(id?.[i]);
				if (findTrans) {
					if (findTrans?.code === 400) {
						if (
							moment
								.duration(
									moment(findTrans?.createdAt).diff(moment("01-08-2024"))
								)
								.asDays() <= 0
						) {
							let findWallet = await WalletModel.findOne({
								user: findTrans?.user,
							});

							let findWallHistory = await WalletHistory.findOne({
								transaction: findTrans?._id,
							});

							await WalletHistory.findByIdAndUpdate(
								findWallHistory?._id,
								{
									prevBalance: Number(findWallet?.available),
									balance:
										Number(findWallet?.available) - Number(findTrans?.amount),
									case: "manual",
									authorizer: req?.user?._id,
								},
								{ new: true }
							);

							await TransactionModel.findByIdAndUpdate(
								findTrans?._id,
								{
									balance:
										Number(findWallet?.available) - Number(findTrans?.amount),
									prevBalance: Number(findWallet?.available),
									description: `Reversal ${findWallet?.description}`,
									status: true,
									statusText: "successful",
									properties: {
										...findTrans?.properties,
										resData: {
											...findTrans?.properties?.resData,
											code: 200,
										},
									},
									case: "manual",
									code: 200,
									authorizer: req?.user?._id,
								},
								{ new: true }
							);

							let update =
								req?.userDomain === "test"
									? {
											test_available:
												Number(findWallet?.test_available) -
												Number(findTrans?.amount),
									  }
									: {
											available:
												Number(findWallet?.available) -
												Number(findTrans?.amount),
									  };

							await WalletModel.findOneAndUpdate(
								{ user: findTrans?.user },
								update,
								{
									new: true,
								}
							);
						} else {
							await TransactionModel.findByIdAndUpdate(
								findTrans?._id,
								{
									status: true,
									statusText: "successful",
									properties: {
										...findTrans?.properties,
										resData: {
											...findTrans?.properties?.resData,
											code: 200,
										},
									},
									case: "manual",
									code: 200,
									authorizer: req?.user?._id,
								},
								{ new: true }
							);
						}
						await manageWebhookCalls(findTrans?.user, findTrans?._id);
					}
				}
			}
		}

		res.json({
			msg: `Transaction(s) validated successfully`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getTransactionsStat = async (req, res) => {
	try {
		let { year } = req?.query;

		if (!year) year = moment().format("YYYY");

		let finder = {
				status: true,
				code: 200,
				domain: "live",
			},
			nFind = [
				{
					$group: {
						_id: {
							month: { $month: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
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
							day: { $dayOfYear: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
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
							week: { $week: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					...finder,
					type: "data",
				},
			},
			mFindAirtime = {
				$match: {
					...finder,
					type: "airtime",
				},
			},
			mFindElectricity = {
				$match: {
					...finder,
					type: "electricity",
				},
			},
			mFindCables = {
				$match: {
					...finder,
					type: "cables",
				},
			},
			mFindBiz = {
				$match: {
					...finder,
					type: "biz",
				},
			},
			mFindEducation = {
				$match: {
					...finder,
					type: "education",
				},
			},
			mFindVerify = {
				$match: {
					...finder,
					type: "verify",
				},
			},
			mFindBulkSMS = {
				$match: {
					...finder,
					type: "bulk_sms",
				},
			},
			find1F = [mFindElectricity, ...nFind],
			find2F = [mFindElectricity, ...nFindDaily],
			find3F = [mFindElectricity, ...nFindWeekly],
			find1M = [mFind, ...nFind],
			find2M = [mFind, ...nFindDaily],
			find3M = [mFind, ...nFindWeekly],
			find1P = [mFindAirtime, ...nFind],
			find2P = [mFindAirtime, ...nFindDaily],
			find3P = [mFindAirtime, ...nFindWeekly],
			find1B = [mFindCables, ...nFind],
			find2B = [mFindCables, ...nFindDaily],
			find3B = [mFindCables, ...nFindWeekly],
			find1E = [mFindEducation, ...nFind],
			find2E = [mFindEducation, ...nFindDaily],
			find3E = [mFindEducation, ...nFindWeekly],
			find1I = [mFindBiz, ...nFind],
			find2I = [mFindBiz, ...nFindDaily],
			find3I = [mFindBiz, ...nFindWeekly],
			find1V = [mFindVerify, ...nFind],
			find2V = [mFindVerify, ...nFindDaily],
			find3V = [mFindVerify, ...nFindWeekly],
			find1BS = [mFindBulkSMS, ...nFind],
			find2BS = [mFindBulkSMS, ...nFindDaily],
			find3BS = [mFindBulkSMS, ...nFindWeekly];

		let dash1Electricity = await TransactionModel.aggregate(find1F),
			dash2Electricity = await TransactionModel.aggregate(find2F),
			dash3Electricity = await TransactionModel.aggregate(find3F),
			dash1Data = await TransactionModel.aggregate(find1M),
			dash2Data = await TransactionModel.aggregate(find2M),
			dash3Data = await TransactionModel.aggregate(find3M),
			dash1Airtime = await TransactionModel.aggregate(find1P),
			dash2Airtime = await TransactionModel.aggregate(find2P),
			dash3Airtime = await TransactionModel.aggregate(find3P),
			dash1Cables = await TransactionModel.aggregate(find1B),
			dash2Cables = await TransactionModel.aggregate(find2B),
			dash3Cables = await TransactionModel.aggregate(find3B),
			dash1Education = await TransactionModel.aggregate(find1E),
			dash2Education = await TransactionModel.aggregate(find2E),
			dash3Education = await TransactionModel.aggregate(find3E),
			dash1Biz = await TransactionModel.aggregate(find1I),
			dash2Biz = await TransactionModel.aggregate(find2I),
			dash3Biz = await TransactionModel.aggregate(find3I),
			dash1Verify = await TransactionModel.aggregate(find1V),
			dash2Verify = await TransactionModel.aggregate(find2V),
			dash3Verify = await TransactionModel.aggregate(find3V),
			dash1BulkSMS = await TransactionModel.aggregate(find1BS),
			dash2BulkSMS = await TransactionModel.aggregate(find2BS),
			dash3BulkSMS = await TransactionModel.aggregate(find3BS);

		let daily = [],
			weekly = [],
			monthly = [];

		for (let m = 1; m < 13; m++) {
			let findElectricityMonthly = dash1Electricity?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findDataMonthly = dash1Data?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeMonthly = dash1Airtime?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findCablesMonthly = dash1Cables?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBizMonthly = dash1Biz?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationMonthly = dash1Education?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findVerifyMonthly = dash1Verify?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBulkSMSMonthly = dash1BulkSMS?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			monthly?.push({
				month: m,
				dataCount: findDataMonthly?.count ? findDataMonthly?.count : 0,
				dataTotal: findDataMonthly?.total ? findDataMonthly?.total : 0,
				electricityCount: findElectricityMonthly?.count
					? findElectricityMonthly?.count
					: 0,
				electricityTotal: findElectricityMonthly?.total
					? findElectricityMonthly?.total
					: 0,
				airtimeCount: findAirtimeMonthly?.count ? findAirtimeMonthly?.count : 0,
				airtimeTotal: findAirtimeMonthly?.total ? findAirtimeMonthly?.total : 0,
				cablesCount: findCablesMonthly?.count ? findCablesMonthly?.count : 0,
				cablesTotal: findCablesMonthly?.total ? findCablesMonthly?.total : 0,
				bizCount: findBizMonthly?.count ? findBizMonthly?.count : 0,
				bizTotal: findBizMonthly?.total ? findBizMonthly?.total : 0,
				educationCount: findEducationMonthly?.count
					? findEducationMonthly?.count
					: 0,
				educationTotal: findEducationMonthly?.total
					? findEducationMonthly?.total
					: 0,
				verifyTotal: findVerifyMonthly?.total ? findVerifyMonthly?.total : 0,
				verifyCount: findVerifyMonthly?.count ? findVerifyMonthly?.count : 0,
				bulkSMSTotal: findBulkSMSMonthly?.total ? findBulkSMSMonthly?.total : 0,
				bulkSMSCount: findBulkSMSMonthly?.count ? findBulkSMSMonthly?.count : 0,
			});
		}

		for (let w = 1; w < 53; w++) {
			let findElectricityWeekly = dash3Electricity?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findDataWeekly = dash3Data?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeWeekly = dash3Airtime?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findCablesWeekly = dash3Cables?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBizWeekly = dash3Biz?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationWeekly = dash3Education?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findVerifyWeekly = dash3Verify?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBulkSMSWeekly = dash3BulkSMS?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);
			weekly?.push({
				week: w,
				dataCount: findDataWeekly?.count ? findDataWeekly?.count : 0,
				dataTotal: findDataWeekly?.total ? findDataWeekly?.total : 0,
				electricityCount: findElectricityWeekly?.count
					? findElectricityWeekly?.count
					: 0,
				electricityTotal: findElectricityWeekly?.total
					? findElectricityWeekly?.total
					: 0,
				airtimeCount: findAirtimeWeekly?.count ? findAirtimeWeekly?.count : 0,
				airtimeTotal: findAirtimeWeekly?.total ? findAirtimeWeekly?.total : 0,
				cablesCount: findCablesWeekly?.count ? findCablesWeekly?.count : 0,
				cablesTotal: findCablesWeekly?.total ? findCablesWeekly?.total : 0,
				bizCount: findBizWeekly?.count ? findBizWeekly?.count : 0,
				bizTotal: findBizWeekly?.total ? findBizWeekly?.total : 0,
				educationCount: findEducationWeekly?.count
					? findEducationWeekly?.count
					: 0,
				educationTotal: findEducationWeekly?.total
					? findEducationWeekly?.total
					: 0,
				verifyTotal: findVerifyWeekly?.total ? findVerifyWeekly?.total : 0,
				verifyCount: findVerifyWeekly?.count ? findVerifyWeekly?.count : 0,
				bulkSMSTotal: findBulkSMSWeekly?.total ? findBulkSMSWeekly?.total : 0,
				bulkSMSCount: findBulkSMSWeekly?.count ? findBulkSMSWeekly?.count : 0,
			});
		}

		for (let d = 1; d < 367; d++) {
			let findElectricityDaily = dash2Electricity?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findDataDaily = dash2Data?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findAirtimeDaily = dash2Airtime?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findCablesDaily = dash2Cables?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBizDaily = dash2Biz?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findEducationDaily = dash2Education?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findVerifyDaily = dash2Verify?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			let findBulkSMSDaily = dash2BulkSMS?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			daily?.push({
				day: d,
				dataCount: findDataDaily?.count ? findDataDaily?.count : 0,
				dataTotal: findDataDaily?.total ? findDataDaily?.total : 0,
				electricityCount: findElectricityDaily?.count
					? findElectricityDaily?.count
					: 0,
				electricityTotal: findElectricityDaily?.total
					? findElectricityDaily?.total
					: 0,
				airtimeCount: findAirtimeDaily?.count ? findAirtimeDaily?.count : 0,
				airtimeTotal: findAirtimeDaily?.total ? findAirtimeDaily?.total : 0,
				cablesCount: findCablesDaily?.count ? findCablesDaily?.count : 0,
				cablesTotal: findCablesDaily?.total ? findCablesDaily?.total : 0,
				bizCount: findBizDaily?.count ? findBizDaily?.count : 0,
				bizTotal: findBizDaily?.total ? findBizDaily?.total : 0,
				educationCount: findEducationDaily?.count
					? findEducationDaily?.count
					: 0,
				educationTotal: findEducationDaily?.total
					? findEducationDaily?.total
					: 0,
				verifyTotal: findVerifyDaily?.total ? findVerifyDaily?.total : 0,
				verifyCount: findVerifyDaily?.count ? findVerifyDaily?.count : 0,
				bulkSMSTotal: findBulkSMSDaily?.total ? findBulkSMSDaily?.total : 0,
				bulkSMSCount: findBulkSMSDaily?.count ? findBulkSMSDaily?.count : 0,
			});
		}

		let main = {
			msg: "Transaction statistics successfully retrieved",
			data: {
				monthly,
				weekly,
				daily,
			},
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

export const findTransactionsStat = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { year } = req?.query,
			{ provider, type, network, category } = req?.body;

		if (!year) year = moment().format("YYYY");

		let finder = {
			status: true,
			code: 200,
			domain: "live",
		};

		if (provider)
			finder = { ...finder, provider: { $regex: provider, $options: "i" } };
		if (type) finder = { ...finder, type: { $regex: type, $options: "i" } };
		if (category)
			finder = {
				...finder,
				transactionType: { $regex: category, $options: "i" },
			};
		if (network)
			finder = {
				...finder,
				"properties.network": { $regex: network, $options: "i" },
			};

		let nFind = [
				{
					$group: {
						_id: {
							month: { $month: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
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
							day: { $dayOfYear: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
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
							week: { $week: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
						},
						total: { $sum: "$amount" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					...finder,
				},
			},
			find1M = [mFind, ...nFind],
			find2M = [mFind, ...nFindDaily],
			find3M = [mFind, ...nFindWeekly];

		let dash1Data = await TransactionModel.aggregate(find1M),
			dash2Data = await TransactionModel.aggregate(find2M),
			dash3Data = await TransactionModel.aggregate(find3M);

		let daily = [],
			weekly = [],
			monthly = [];

		for (let m = 1; m < 13; m++) {
			let findDataMonthly = dash1Data?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			monthly?.push({
				month: m,
				dataCount: findDataMonthly?.count ? findDataMonthly?.count : 0,
				dataTotal: findDataMonthly?.total ? findDataMonthly?.total : 0,
			});
		}
		for (let w = 1; w < 53; w++) {
			let findDataWeekly = dash3Data?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);

			weekly?.push({
				week: w,
				dataCount: findDataWeekly?.count ? findDataWeekly?.count : 0,
				dataTotal: findDataWeekly?.total ? findDataWeekly?.total : 0,
			});
		}
		for (let d = 1; d < 367; d++) {
			let findDataDaily = dash2Data?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			daily?.push({
				day: d,
				dataCount: findDataDaily?.count ? findDataDaily?.count : 0,
				dataTotal: findDataDaily?.total ? findDataDaily?.total : 0,
			});
		}

		let main = {
			msg: "Transaction statistics successfully retrieved",
			data: {
				monthly,
				weekly,
				daily,
			},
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

export const getDataTransactionsStat = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { year } = req?.query,
			{ provider, network, category } = req?.body;

		if (!year) year = moment().format("YYYY");

		let finder = {
			status: true,
			code: 200,
			domain: "live",
			type: "data",
		};

		if (provider)
			finder = { ...finder, provider: { $regex: provider, $options: "i" } };
		if (category)
			finder = {
				...finder,
				transactionType: { $regex: category, $options: "i" },
			};
		if (network)
			finder = {
				...finder,
				"properties.network": { $regex: network, $options: "i" },
			};

		let nFind = [
				{
					$group: {
						_id: {
							month: { $month: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
						},
						total: { $sum: "$profit" },
						count: { $sum: 1 },
					},
				},
			],
			nFindDaily = [
				{
					$group: {
						_id: {
							day: { $dayOfYear: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
						},
						total: { $sum: "$profit" },
						count: { $sum: 1 },
					},
				},
			],
			nFindWeekly = [
				{
					$group: {
						_id: {
							week: { $week: { date: "$createdAt", timezone: "+01" } },
							year: { $year: { date: "$createdAt", timezone: "+01" } },
						},
						total: { $sum: "$profit" },
						count: { $sum: 1 },
					},
				},
			],
			mFind = {
				$match: {
					...finder,
				},
			},
			find1M = [mFind, ...nFind],
			find2M = [mFind, ...nFindDaily],
			find3M = [mFind, ...nFindWeekly];

		let dash1Data = await TransactionModel.aggregate(find1M),
			dash2Data = await TransactionModel.aggregate(find2M),
			dash3Data = await TransactionModel.aggregate(find3M);

		let daily = [],
			weekly = [],
			monthly = [];

		for (let m = 1; m < 13; m++) {
			let findDataMonthly = dash1Data?.find(
				item =>
					item?._id?.month?.toString() === m?.toString() &&
					item?._id?.year?.toString() === year
			);
			monthly?.push({
				month: m,
				dataCount: findDataMonthly?.count ? findDataMonthly?.count : 0,
				dataTotal: findDataMonthly?.total ? findDataMonthly?.total : 0,
			});
		}
		for (let w = 1; w < 53; w++) {
			let findDataWeekly = dash3Data?.find(
				item =>
					item?._id?.week?.toString() === w?.toString() &&
					item?._id?.year?.toString() === year
			);

			weekly?.push({
				week: w,
				dataCount: findDataWeekly?.count ? findDataWeekly?.count : 0,
				dataTotal: findDataWeekly?.total ? findDataWeekly?.total : 0,
			});
		}
		for (let d = 1; d < 367; d++) {
			let findDataDaily = dash2Data?.find(
				item =>
					item?._id?.day?.toString() === d?.toString() &&
					item?._id?.year?.toString() === year
			);
			daily?.push({
				day: d,
				dataCount: findDataDaily?.count ? findDataDaily?.count : 0,
				dataTotal: findDataDaily?.total ? findDataDaily?.total : 0,
			});
		}

		let main = {
			msg: "Data transaction statistics successfully retrieved",
			data: {
				monthly,
				weekly,
				daily,
			},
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

export const manageWebhookCalls = async (user, transaction) => {
	let userFind = await UserModel.findById(user),
		userApi = await ApikeyModel.findOne({ user }),
		findTrans = await TransactionModel.findOne({
			channel: "api",
			_id: transaction,
		}),
		webhookUrl = findTrans?.callbackUrl || userApi?.webhook || null;

	if (findTrans && webhookUrl && userFind) {
		let findWebook = await WebhookModel.findOne({ user, transaction });
		if (!findWebook) {
			findWebook = new WebhookModel({
				user,
				transaction,
			});
			await findWebook?.save();
		}
		let body = {
			code: findTrans?.code,
			type: findTrans?.type,
			reference: findTrans?.item_id,
			description: findTrans?.description,
			message: findTrans?.statusText,
		};
		if (findTrans?.properties?.data_pin)
			body = { ...body, data_pin: findTrans?.properties?.data_pin };
		if (findTrans?.properties?.token)
			body = { ...body, token: findTrans?.properties?.token };
		if (findTrans?.properties?.unit)
			body = { ...body, unit: findTrans?.properties?.unit };

		let hash = crypto
			.createHmac("sha512", userApi?.live_key)
			.update(JSON.stringify(body))
			.digest("hex");

		try {
			let resp = await axios.post(webhookUrl, body, {
				headers: {
					[`x-webhook-signature`]: hash,
				},
			});

			await WebhookModel.findByIdAndUpdate(findWebook?._id, {
				attempt: findWebook?.attempt + 1,
				code: resp?.status,
				response: resp?.data,
			});
		} catch (error) {
			await WebhookModel.findByIdAndUpdate(findWebook?._id, {
				attempt: findWebook?.attempt + 1,
				code: error?.response?.status || 400,
				response: error?.response?.data,
			});
		}
	}
};

export const resendWebhookCalls = async () => {
	try {
		let findAll = await WebhookModel.find({
			attempt: { $lt: 6 },
			code: { $nin: [200, 201] },
		});

		for (let w = 0; w < findAll?.length; w++) {
			const element = findAll?.[w];

			await manageWebhookCalls(element?.user, element?.transaction);
		}
		console.log(
			{ webhook: findAll?.length, time: moment().format("DD/MM/YYYY hh:mm A") },
			"webhook resend"
		);
	} catch (error) {
		console.log(
			{ error: error?.message, time: moment().format("DD/MM/YYYY hh:mm A") },
			"webhook resend error"
		);
	}
};


export const manageClubKonnectCallback = async (req, res) => {
	try {
		console.log({ body: req?.body, headers: req?.headers, query: req?.query });

		let data = req?.query,
			findTransaction = await TransactionModel.findOne({
				item_id: data?.requestid,
				reference: data?.orderid,
				code: 400,
			});

		if (!findTransaction)
			return ErrorResponse(res, 400, "Invalid Id", "reference");

		if (["ORDER_CANCELLED"]?.includes(data?.orderstatus?.toString())) {
			let wallet = await WalletModel.findOne({
				user: findTransaction?.user?._id || findTransaction?.user,
			});
			await TransactionModel.findByIdAndUpdate(findTransaction?._id, {
				code: 300,
				properties: {
					...findTransaction?.properties,
					resData: data,
				},
				statusText: data?.orderremark,
				status: false,
			});
			let today = moment(moment().subtract(2, "hours"));
			let date = today.toISOString();

			if (findTransaction?.walletType === "MAIN_WALLET") {
				await WalletModel.findByIdAndUpdate(wallet?._id, {
					available: wallet?.available + findTransaction?.amount,
				});
				try {
					var wallet_item_id = await getSerialNo(null, WalletHistory, "WH|W", {
						user: findTransaction?.user?._id || findTransaction?.user,
						title: "wallet",
						createdAt: {
							$gte: date,
						},
					});
				} catch (error) {
					console.log({ error: error.message });
				}

				let datum = {
					transaction: findTransaction?._id,
					user: findTransaction?.user?._id || findTransaction?.user,
					prevBalance: wallet?.available,
					balance: wallet?.available + Number(findTransaction?.amount),
					amount: findTransaction?.amount,
					item_id: wallet_item_id,
					domain: findTransaction?.domain,
					channel: findTransaction?.channel,
					deviceProperties: findTransaction?.deviceProperties,
					usage: findTransaction?.type,
					type: "credit",
				};

				if (findTransaction?.type === "electricity")
					datum = {
						...datum,
						description: `${findTransaction?.properties?.disco} Electricity Purchase Reversal`,
					};
				if (findTransaction?.type === "airtime")
					datum = {
						...datum,
						description: `${findTransaction?.properties?.network} Airtime Purchase Reversal`,
					};
				if (findTransaction?.type === "data") {
					var findPlanId = await DataPlanModel.findOne({
						planId: findTransaction?.properties?.planId?.toString(),
					}).populate("category biller");
					datum = {
						...datum,
						description: `${
							findPlanId?.network || findTransaction?.transactionType || ""
						} ${findPlanId?.allowance || ""}${
							findPlanId?.size || ""
						} Data Purchase Reversal`,
					};
				}
				if (findTransaction?.type === "education")
					datum = {
						...datum,
						description: `${findTransaction?.properties?.type} Education Purchase Reversal`,
					};
				if (findTransaction?.type === "cables")
					datum = {
						...datum,
						description: `${findTransaction?.properties?.packagename} Cable Purchase Reversal`,
					};

				var newHistory = new WalletHistory({ ...datum });
				await newHistory?.save();
				console.log({ newHistory }, "main_wallet", {
					findTransaction: findTransaction,
				});
			} else if (findTransaction?.walletType === "CG_WALLET") {
				if (findTransaction?.type === "data") {
					var findPlanId = await DataPlanModel.findOne({
						planId: findTransaction?.properties?.planId?.toString(),
					}).populate("category biller");
					var volume;

					if (findPlanId?.size === "GB") volume = findPlanId?.allowance;
					else if (findPlanId?.size === "MB")
						volume = findPlanId?.allowance / 1000;
					else if (findPlanId?.size === "TB")
						volume = findPlanId?.allowance * 1000;

					var findCgWallet = await CgBalanceModel.findOne({
						user: findTransaction?.user?._id || findTransaction?.user,
						category: findPlanId?.category?._id,
					});
					let update1 = {
						volume: Number(findCgWallet?.volume) + Number(volume),
					};
					await CgBalanceModel.findByIdAndUpdate(findCgWallet?._id, update1, {
						new: true,
					});
					try {
						var wallet_item_id = await getSerialNo(
							null,
							CgHistoryModel,
							"CG|W",
							{
								user: findTransaction?.user?._id || findTransaction?.user,
								title: "wallet",
								createdAt: {
									$gte: date,
								},
							}
						);
					} catch (error) {
						console.log({ error: error.message });
					}

					var newHistory = new CgHistoryModel({
						transaction: findTransaction?._id,
						user: findTransaction?.user?._id || findTransaction?.user,
						prevBalance: findCgWallet?.volume,
						balance: findCgWallet?.volume + Number(volume),
						amount: volume,
						description: `${
							findPlanId?.network || findTransaction?.transactionType || ""
						} ${findPlanId?.allowance || ""}${
							findPlanId?.size || ""
						} CG Data Purchase Reversal`,
						item_id: wallet_item_id,
						domain: findTransaction?.domain,
						channel: findTransaction?.channel,
						deviceProperties: findTransaction?.deviceProperties,
						usage: "data",
					});

					await newHistory?.save();
				}
			}
		}
		if (["ORDER_COMPLETED"]?.includes(data?.orderstatus?.toString())) {
			let upd = {
				code: 200,
				properties: {
					...findTransaction?.properties,
					resData: data,
					dataRes: {
						...findTransaction?.properties?.dataRes,
						code: 200,
					},
				},
				status: true,
				statusText: data?.orderremark,
			};

			if (data?.TXN_EPIN) {
				upd = {
					...upd,
					properties: { ...upd?.properties, data_pin: data?.TXN_EPIN },
				};
			}
			await TransactionModel.findByIdAndUpdate(findTransaction?._id, upd);
		}

		res.json({ msg: "Viola" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};