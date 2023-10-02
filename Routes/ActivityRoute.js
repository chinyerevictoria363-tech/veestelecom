import express from "express";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import { APIfeatures, pagination } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";
// import TransactionModel from "../Models/TransactionModel.js";
// import WalletHistory from "../Models/WalletHistory.js";
// import moment from "moment";

let router = express.Router();

// let deleteAllFunc = async () => {
// 	try {
// 		let today = moment(moment().subtract(32, "days"));
// 		let date = today.toISOString();

// 		let find = {
// 				createdAt: {
// 					$lte: date,
// 				},
// 			},
// 			find2 = {
// 				...find,
// 				code: 300,
// 			},
// 			find3 = {
// 				...find,
// 				title: { $in: ["commission", "bonus"] },
// 			};
// 		let findTrans = await TransactionModel.find(find2);
// 		let findNotWallet = await WalletHistory.find(find3);

// 		await TransactionModel.deleteMany(find2);
// 		await WalletHistory.deleteMany(find3);

// 		console.log(
// 			"Done",
// 			{ wallet: findNotWallet?.length },
// 			{ transactions: findTrans?.length }
// 		);
// 	} catch (error) {
// 		console.log({ error: error?.message });
// 	}
// };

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

		let totalData = await ActivityModel.find();

		let paginate = pagination(
			totalData?.length,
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
