import express from "express";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import { APIfeatures, pagination } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
import TransactionModel from "../Models/TransactionModel.js";
import WalletHistory from "../Models/WalletHistory.js";
import moment from "moment";
import NotificationModel from "../Models/NotificationModel.js";
import LoginModel from "../Models/LoginModel.js";
import UserModel from "../Models/UserModel.js";
import { client } from "../Server.js";
import { getCachedProduct } from "../Controllers/TransactionController.js";
import { Paginator } from "../Middlewares/Paginator.js";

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
		let findTrans = await TransactionModel.find(find2)?.countDocuments();
		let findNotWallet = await WalletHistory.find(find)?.countDocuments();
		let findActivity = await ActivityModel.find(find)?.countDocuments();
		let findNotifications = await NotificationModel.find(
			find
		)?.countDocuments();

		await TransactionModel.deleteMany(find2);
		if (
			![
				"Kemtech Enterprises",
				"Mel Data Services",
				"Vickybest Telecom",
				"Yema Telecom",
				"Vee's Telecom",
				"Bliz",
				"Allbrite Digitals",
				"Teetop Digitals",
				"TEETOP DIGITALS",
			]?.includes(process.env.AGENT_ACCOUNT_NAME)
		)
			await WalletHistory.deleteMany(find);
		await ActivityModel.deleteMany(find);
		await NotificationModel.deleteMany(find);

		console.log(
			"Done",
			{ wallet: findNotWallet },
			{ activity: findActivity },
			{ notifications: findNotifications },
			{ transactions: findTrans }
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
		let findTrans = await TransactionModel.find(find2)?.countDocuments();
		let findNotWallet = await WalletHistory.find(find)?.countDocuments();
		let findActivity = await ActivityModel.find(find3)?.countDocuments();
		let findNotifications = await NotificationModel.find(
			find
		)?.countDocuments();
		let findLogin = await LoginModel.find(find)?.countDocuments();

		await TransactionModel.deleteMany(find2);
		await WalletHistory.deleteMany(find);
		await ActivityModel.deleteMany(find3);
		await NotificationModel.deleteMany(find);
		await LoginModel.deleteMany(find);

		console.log(
			"Done",
			{ wallet: findNotWallet },
			{ activity: findActivity },
			{ notifications: findNotifications },
			{ transactions: findTrans },
			{ login: findLogin }
		);
		// if (
		// 	["Teetop Digitals", "TEETOP DIGITALS", "Vickybest Telecom"]?.includes(
		// 		process.env.AGENT_ACCOUNT_NAME
		// 	)
		// ) {
		// 	let today = moment(moment().subtract(2, "months"));
		// 	let date = today.toISOString();
		// 	let find = {
		// 			createdAt: {
		// 				$lte: date,
		// 			},
		// 		},
		// 		findWallet2,
		// 		findTrans2;
		// 	await TransactionModel.deleteMany({ ...find, code: { $nin: [400] } });
		// 	if (
		// 		["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
		// 			process?.env?.AGENT_ACCOUNT_NAME
		// 		)
		// 	) {
		// 		findTrans2 = await TransactionModel.find({
		// 			...find,
		// 			code: { $nin: [400] },
		// 		});
		// 		await WalletHistory.deleteMany({
		// 			...find,
		// 			transaction: { $in: findTrans2?.map(it => it?._id) },
		// 		});
		// 		findWallet2 = await WalletHistory.find({
		// 			...find,
		// 			transaction: { $in: findTrans2?.map(it => it?._id) },
		// 		})?.countDocuments();
		// 	}
		// 	console.log("Done", {
		// 		transactions: findTrans2?.length,
		// 		wallet: findWallet2,
		// 	});
		// }
	} catch (error) {
		console.log({ error: error?.message });
	}
};

// deleteAllFuncWeekly();
// deleteAllFunc();

router
	.route("/")
	.get(UserAuth, UserAdminAuth, getCachedProduct, async (req, res) => {
		try {
			req.query = {
				...req?.query,
				limit: req?.query?.limit ? req?.query?.limit : 200,
			};

			let find = { domain: "live" },
				{ search, myCase, general } = req?.query;

			if (!req?.user?.isAdmin) find = { ...find, user: req?.user?._id };
			else if (req?.user?.isAdmin && myCase === "webadmin")
				find = { ...find, user: req?.user?._id };
			else
				find = {
					...find,
					isAdmin: general ? false : true,
				};

			if (search) {
				let find2 = [
					{
						message: { $regex: search, $options: "i" },
					},
				];
				if (req?.user?.isAdmin && myCase !== "webadmin") {
					let findCase = {
						$or: [
							{ firstName: { $regex: search, $options: "i" } },
							{ lastName: { $regex: search, $options: "i" } },
							{ email: { $regex: search, $options: "i" } },
							{ telephone: { $regex: search, $options: "i" } },
						],
					};
					if (general) {
						findCase = { ...findCase };
					} else {
						findCase = { ...findCase, isAdmin: true };
					}
					let findUser = await UserModel.find(findCase);
					if (findUser?.length > 0) {
						find2 = [
							...find2,
							{ user: { $in: findUser?.map(item => item?._id) } },
						];
					}
				}
				find = {
					...find,
					$or: find2,
				};
			}

			// let features = new APIfeatures(
			// 	ActivityModel.find(find),
			// 	req?.query,
			// 	"-createdAt"
			// )
			// 	.paginating()
			// 	.sorting();

			// let data = await features.query
			// 	.populate("user", "firstName lastName email telephone")
			// 	.populate({ path: "reference" });

			// 	let totalData = await ActivityModel.find(find).countDocuments();

			// let paginate = pagination(
			// 	totalData,
			// 	req?.query?.page,
			// 	req?.query?.limit,
			// 	data?.length
			// 	);
			let paginator = await Paginator(ActivityModel, find, {
				...req?.query,
				populate: [
					{
						path: "user",
						select: "lastName firstName email privilege telephone",
					},
					{ path: "reference" },
				],
				sort: "-createdAt",
			});

			let main = {
				msg: "Activities retrieved successfully",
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
				error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
			});
		}
	});

export default router;
