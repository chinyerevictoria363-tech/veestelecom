import express from "express";
import { UserAdminAuth, UserAuth } from "../Middlewares/Auth.js";
import { APIfeatures, pagination } from "../Middlewares/ClassExports.cjs";
import ActivityModel from "../Models/ActivityModel.js";

let router = express.Router();

router.route("/").get(UserAuth, UserAdminAuth, async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 200,
		};

		let features = new APIfeatures(
			ActivityModel.find(),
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
