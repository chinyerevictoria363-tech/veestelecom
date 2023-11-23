import express from "express";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import { APIfeatures, pagination } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import moment from "moment";
import NotificationModel from "../Models/NotificationModel.js";
import LoginModel from "../Models/LoginModel.js";

let router = express.Router();

export let deleteAllFunc = async () => {
	try {
		let today = moment(moment().subtract(32, "days"));
		let date = today.toISOString();

		let find = {
				createdAt: {
					$lte: date,
				},
			},
			find2 = {
				...find,
				code: 300,
			};
		let findTrans = await TransactionModel.find(find2);
		let findNotWallet = await WalletHistory.find(find);
		let findActivity = await ActivityModel.find(find);
		let findNotifications = await NotificationModel.find(find);

		await TransactionModel.deleteMany(find2);
		await WalletHistory.deleteMany(find);
		await ActivityModel.deleteMany(find);
		await NotificationModel.deleteMany(find);

		console.log(
			"Done",
			{ wallet: findNotWallet?.length },
			{ activity: findActivity?.length },
			{ notifications: findNotifications?.length },
			{ transactions: findTrans?.length }
		);
	} catch (error) {
		console.log({ error: error?.message });
	}
};

export let deleteAllFuncWeekly = async () => {
	try {
		let today = moment(moment().subtract(7, "days"));
		let date = today.toISOString();
		let find = {
				createdAt: {
					$lte: date,
				},
			},
			find2 = {
				...find,
				code: 300,
			},
			find3 = {
				...find,
				message: { $in: ["Successful Login", "Successful Logout"] },
			};
		let findTrans = await TransactionModel.find(find2);
		let findNotWallet = await WalletHistory.find(find);
		let findActivity = await ActivityModel.find(find3);
		let findNotifications = await NotificationModel.find(find);
		let findLogin = await LoginModel.find(find);

		await TransactionModel.deleteMany(find2);
		await WalletHistory.deleteMany(find);
		await ActivityModel.deleteMany(find3);
		await NotificationModel.deleteMany(find);
		await LoginModel.deleteMany(find);

		console.log(
			"Done",
			{ wallet: findNotWallet?.length },
			{ activity: findActivity?.length },
			{ notifications: findNotifications?.length },
			{ transactions: findTrans?.length },
			{ login: findLogin?.length }
		);
		if (
			["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
				process.env.AGENT_ACCOUNT_NAME
			)
		) {
			let today = moment(moment().subtract(1.5, "months"));
			let date = today.toISOString();
			let find = {
				createdAt: {
					$lte: date,
				},
			};
			let findTrans2 = await TransactionModel.find(find);
			await TransactionModel.deleteMany(find);
			console.log("Done", { transactions: findTrans2?.length });
		}
	} catch (error) {
		console.log({ error: error?.message });
	}
};

// deleteAllFunc();

router.route("/").get(UserAuth, async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 200,
		};
		let find = { domain: "live" },
			{ search, myCase } = req?.query;

		if (!req?.user?.isAdmin) find = { ...find, user: req?.user?._id };
		else if (req?.user?.isAdmin && myCase === "admin")
			find = { ...find, user: req?.user?._id };
		else
			find = {
				...find,
				isAdmin: true,
			};

		if (search) {
			let find2 = [
				{
					message: { $regex: search, $options: "i" },
				},
			];
			find = {
				...find,
				$or: find2,
			};
		}

		let features = new APIfeatures(
			ActivityModel.find(find),
			req?.query,
			"-createdAt"
		)
			.paginating()
			.sorting();

		let data = await features.query
			.populate("user", "firstName lastName email telephone")
			.populate({ path: "reference" });

		let totalData = await ActivityModel.find()?.countDocuments();

		let paginate = pagination(
			totalData,
			req?.query?.page,
			req?.query?.limit,
			data?.length
		);

		res.json({
			msg: "Activities retrieved successfully",
			data,
			paginate,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
});

export default router;
