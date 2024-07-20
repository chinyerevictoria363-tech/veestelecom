import { validationResult } from "express-validator";
import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	APIfeatures,
	ErrorResponse,
	numberWithCommas,
	pagination,
} from "../Middlewares/ClassExports.cjs";
import BecomeAgentModel from "../Models/BecomeAgentModel.js";
import NotificationModel from "../Models/NotificationModel.js";
import UseCaseModel from "../Models/UseCaseModel.js";
import UserModel from "../Models/UserModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import WalletModel from "../Models/WalletModel.js";
import { getSerialNo } from "./DataController.js";
import moment from "moment";

export let isValidHttpUrl = string => {
	var pattern = new RegExp(
		"^(https?:\\/\\/)?" + // protocol
			"((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|" + // domain name
			"((\\d{1,3}\\.){3}\\d{1,3}))" + // OR ip (v4) address
			"(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*" + // port and path
			"(\\?[;&a-z\\d%_.~+=-]*)?" + // query string
			"(\\#[-a-z\\d_]*)?$",
		"i"
	); // fragment locator
	return !!pattern.test(string);
};

export const becomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let {
			businessName,
			stateOfResidence,
			// ninNumber,
			// dateOfBirth,
			// websiteURL,
			privilege,
		} = req.body;

		let privilegeArr = ["reseller", "topuser", "standalone"];

		if (!privilegeArr?.includes(privilege))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Invalid privilege type",
					param: "privilege",
					suggestions: privilegeArr,
				},
			]);

		let usecase = await UseCaseModel.find();
		let amount = 0;
		let wallet = await WalletModel.findOne({ user: req?.user?._id });

		if (!wallet)
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"wallet"
			);

		if (usecase?.[0]?.resellerUpgrade !== "enable" && privilege === "reseller")
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"usecase"
			);
		if (usecase?.[0]?.standaloneUpgrade !== "enable" && privilege === "standalone")
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"usecase"
			);

		if (usecase?.[0]?.topuserUpgrade !== "enable" && privilege === "topuser")
			return ErrorResponse(
				res,
				400,
				"This service is currently unavailable, please try again later",
				"usecase"
			);

		if (
			usecase?.[0]?.resellerUpgrade === "enable" &&
			privilege === "reseller"
		) {
			amount = usecase?.[0]?.resellerUpgradeFee;
			if (Number(usecase?.[0]?.resellerUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`You currently have insufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.resellerUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}
		
		if (
			usecase?.[0]?.standaloneUpgrade === "enable" &&
			privilege === "standalone"
		) {
			amount = usecase?.[0]?.standaloneUpgradeFee;
			if (Number(usecase?.[0]?.standaloneUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`You currently have insufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.standaloneUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		if (usecase?.[0]?.topuserUpgrade === "enable" && privilege === "topuser") {
			amount = usecase?.[0]?.topuserUpgradeFee;
			if (Number(usecase?.[0]?.topuserUpgradeFee) > Number(wallet?.available))
				return ErrorResponse(
					res,
					400,
					`You currently have insufficient wallet fund to proceed. Wallet: NGN ${numberWithCommas(
						Number(wallet?.available).toFixed(2)
					)}; Fee: NGN ${numberWithCommas(
						Number(usecase?.[0]?.topuserUpgradeFee).toFixed(2)
					)}`,
					"wallet"
				);
		}

		if (req?.user?.privilege === "topuser" && privilege === "topuser")
			return ErrorResponse(
				res,
				400,
				"You cannot upgrade to a state you already at",
				"privilege"
			);
		if (req?.user?.privilege === "reseller" && privilege === "reseller")
			return ErrorResponse(
				res,
				400,
				"You cannot upgrade to a state you already at",
				"privilege"
			);
		if (req?.user?.privilege === "standalone" && privilege === "standalone")
			return ErrorResponse(
				res,
				400,
				"You cannot upgrade to a state you already at",
				"privilege"
			);

		let findRequest = await BecomeAgentModel.findOne({
			status: false,
			privilege,
			user: req?.user?._id,
		});

		if (findRequest)
			return ErrorResponse(
				res,
				400,
				"You have a pending request. Please be patient for a response.",
				"request"
			);

		let errArr = [];

		// 	let findURL = await BecomeAgentModel.findOne({
		// 		websiteURL,
		// 		status: true,
		// 		statusText: "approved",
		// 	});

		// 	if (findURL)
		// 		errArr?.push({ msg: "Website URL exist", param: "websiteURL" });
		// }
		let findBusinessName = await BecomeAgentModel.findOne({
			businessName,
			status: true,
			statusText: "approved",
		});

		if (findBusinessName)
			errArr?.push({ msg: "Business name exist", param: "businessName" });

		// let findNin = await BecomeAgentModel.findOne({
		// 	ninNumber,
		// 	status: true,
		// 	statusText: "approved",
		// });

		// if (findNin)
		// 	errArr?.push({ msg: "NIN number exist", param: "businessName" });

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let newAgent = new BecomeAgentModel({
			privilege,
			user: req?.user?._id,
			// websiteURL,
			businessName,
			stateOfResidence,
			// dateOfBirth,
			// ninNumber,
			amount,
			channel: req?.userAuth,
			accountPrivilege: req?.user?.privilege,
		});

		await newAgent?.save();

		let findAllAgent = await UserModel.find({ isAdmin: true }),
			allArr = [];

		for (let a = 0; a < findAllAgent.length; a++) {
			allArr?.push(findAllAgent?.[a]?._id);
		}

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [...allArr?.reverse()],
				message: `${req?.user?.lastName} ${req?.user?.firstName} of privilege:${req?.user?.privilege} submitted a request to become a ${privilege}`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		try {
			let today = moment(moment().subtract(24, "hours"));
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
			return ErrorResponse(res, 400, error.message, "model");
		}

		var newHistory = new WalletHistory({
			transaction: newAgent?._id,
			user: req?.user?._id,
			prevBalance: wallet?.available,
			balance: Number(wallet?.available) - Number(amount),
			usage: "upgrade",
			description: `Upgrade to ${privilege?.toUpperCase()} fee`,
			amount,
			item_id: wallet_item_id,
			transPath: "BecomeAgent",
		});

		await newHistory?.save();

		await WalletModel.findOneAndUpdate(
			{ user: req?.user?._id },
			{
				available: Number(wallet?.available) - Number(amount),
			},
			{ new: true }
		);

		res.status(201).json({
			msg: `Request to be a ${privilege} submitted for processing`,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const approveBecomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid id", "id");

		let findId = await BecomeAgentModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Request data not found", "id");

		if (findId?.status)
			return ErrorResponse(res, 404, `Request data already responded to`, "id");

		let { privilege, user } = findId;

		await UserModel.findByIdAndUpdate(
			user,
			{
				privilege,
			},
			{ new: true }
		);

		await BecomeAgentModel.findByIdAndUpdate(
			findId?._id,
			{
				status: true,
				statusText: "approved",
				authorizer: req?.user?._id,
			},
			{ new: true }
		);

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [user],
				message: `Your request to be a ${privilege} has been approved`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let sendDetail = await BecomeAgentModel.findById(findId?._id).populate(
			"user",
			"email lastName firstName avatar privilege"
		);

		res.json({
			msg: `${sendDetail?.user?.lastName} upgraded to ${privilege}`,
			data: sendDetail,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const declineBecomeAnAgentTopUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params,
			{ reason } = req?.body;

		let checkId = isValidObjectId(id);

		if (!checkId) return ErrorResponse(res, 400, "Invalid id", "id");

		let findId = await BecomeAgentModel.findById(id);

		if (!findId) return ErrorResponse(res, 404, "Data not found", "id");

		if (findId?.status)
			return ErrorResponse(res, 404, `Request data already responded to`, "id");

		let { privilege, user } = findId;

		let usecase = await UseCaseModel.find();
		let wallet = await WalletModel.findOne({ user }),
			amount = 0;

		if (privilege === "reseller") {
			amount = usecase?.[0]?.resellerUpgradeFee;
		}
		if (privilege === "standalone") {
			amount = usecase?.[0]?.standaloneUpgradeFee;
		}

		if (privilege === "topuser") {
			amount = usecase?.[0]?.topuserUpgradeFee;
		}

		try {
			let today = moment(moment().subtract(24, "hours"));
			let date = today.toISOString();
			var wallet_item_id = await getSerialNo(res, WalletHistory, "WH|W", {
				user,
				title: "wallet",
				createdAt: {
					$gte: date,
				},
			});
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message, "model");
		}

		await WalletHistory.findOneAndUpdate(
			{
				transaction: findId?._id,
			},
			{ upgradeRefund: "refunded" }
		);

		var newHistory = new WalletHistory({
			transaction: findId?._id,
			user,
			prevBalance: wallet?.available,
			balance: Number(wallet?.available) + Number(amount),
			usage: "upgrade",
			description: `Upgrade to ${privilege?.toUpperCase()} fee refund`,
			amount,
			item_id: wallet_item_id,
			transPath: "BecomeAgent",
			type: "credit",
		});

		await newHistory?.save();

		await WalletModel.findOneAndUpdate(
			{ user },
			{
				available: Number(wallet?.available) + Number(amount),
			},
			{ new: true }
		);

		await BecomeAgentModel.findByIdAndUpdate(
			findId?._id,
			{
				status: true,
				statusText: "declined",
				reason,
				authorizer: req?.user?._id,
			},
			{ new: true }
		);

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: [user],
				message: `Your request to be a ${privilege} has been declined.\n Reason: ${reason}`,
				priority: true,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		let sendDetail = await BecomeAgentModel.findById(findId?._id).populate(
			"user",
			"email lastName firstName avatar privilege"
		);

		res.json({
			msg: `${sendDetail?.user?.lastName} upgrading request to ${privilege} declined`,
			data: sendDetail,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const getBecomeAnAgentTopUser = async (req, res) => {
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

		let { search } = req?.query;

		let find = {};
		if (search) {
			let find2 = [
				{
					businessName: { $regex: search, $options: "i" },
				},
				{
					stateOfResidence: { $regex: search, $options: "i" },
				},
				{
					ninNumber: { $regex: search, $options: "i" },
				},
				{
					websiteURL: { $regex: search, $options: "i" },
				},
				{
					privilege: { $regex: search, $options: "i" },
				},
				{
					statusText: { $regex: search, $options: "i" },
				},
			];

			if (req?.user?.isAdmin) {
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

				if (searchUsers?.length > 0)
					find2 = [...find2, { user: { $in: users } }];
			}
			find = {
				...find,
				$or: [...find2],
			};
		}

		let features = new APIfeatures(
			BecomeAgentModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query.populate(
			"user authorizer",
			"firstName lastName email telephone privilege isAdmin"
		);

		let totalData = await BecomeAgentModel.find(find);

		let paginate = pagination(
			totalData?.length,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		let fee = 0;

		let findWallet = await WalletHistory.find({
			title: "wallet",
			type: "debit",
			usage: "upgrade",
			upgradeRefund: { $nin: ["refunded"] },
		});

		fee = findWallet?.reduce((ac, i) => (ac += i?.amount), 0);

		res.json({
			msg: "Data successfully retrieved",
			data,
			paginate,
			search,
			fee,
			approved: totalData?.filter(
				it => it?.statusText?.toLowerCase() === "approved"
			)?.length,
			declined: totalData?.filter(
				it => it?.statusText?.toLowerCase() === "declined"
			)?.length,
		});
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};
