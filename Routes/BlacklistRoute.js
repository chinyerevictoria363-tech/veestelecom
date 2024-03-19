import express from "express";
import { check, query, validationResult } from "express-validator";
import { Paginator } from "../Middlewares/Paginator.js";
import BlacklistModel from "../Models/BlacklistModel.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	isValidObjectId,
} from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

const router = express.Router();

router
	.route("/")
	.get(
		UserAuth,
		UserAdminAuth,
		[query("type", "Type required").notEmpty()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				let find = {},
					{ type, search } = req?.query;

				find.type = type;

				if (search) {
					find = {
						...find,
						$or: [{ reference: search }],
					};
				}

				let paginator = await Paginator(BlacklistModel, find, {
					...req?.query,
					populate: [
						{
							path: "user updated",
							select: "lastName firstName email privilege telephone",
							strictPopulate: false,
						},
					],
					sort: "-createdAt",
				});

				res.json({
					msg: "Blacklist retrieved successfully",
					...paginator,
					search,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					msg: `Server: ${error.message}`,
					error: [{ msg: `Server: ${error.message}`, path: "server" }],
				});
			}
		}
	)
	.post(
		UserAuth,
		UserActive,
		UserAdminAuth,
		[
			check("reference", "Reference required").notEmpty(),
			check("type", "Type required").notEmpty(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				let { reference, type } = req.body;

				let datum = { reference, type, user: req?.user?._id };

				let findRef = await BlacklistModel.findOne({ reference });

				if (findRef)
					return ErrorResponse(res, 400, "Reference Exist", "reference");

				var newSet = new BlacklistModel(datum);
				await newSet.save();

				res.json({
					msg: `Blacklist ${reference} added`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					msg: `Server: ${error.message}`,
					error: [{ msg: `Server: ${error.message}`, path: "server" }],
				});
			}
		}
	)
	.put(
		UserAuth,
		UserActive,
		[
			query("blacklist", "Blacklist id is required").isMongoId(),
			check("reference", "Reference required").notEmpty(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				let { reference } = req.body,
					{ blacklist } = req?.query;

				var errArr = [];

				let checkId = isValidObjectId(blacklist);

				if (!checkId)
					errArr?.push({
						msg: "Invalid blacklist id",
						path: "blacklist",
					});
				if (checkId) {
					var findBlacklist = await BlacklistModel.findById(blacklist);

					if (!findBlacklist)
						errArr.push({ msg: "Blacklist not found", path: "blacklist" });
				}

				let findRef = await BlacklistModel.findOne({ reference });

				if (findRef && findRef?._id?.toString() !== blacklist)
					errArr.push({ msg: "Reference exist", path: "reference" });

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await BlacklistModel.findByIdAndUpdate(blacklist, {
					reference: reference || findBlacklist?.reference,
					updatedUser: req?.user?._id,
				});

				let newSet = await BlacklistModel.findById(blacklist);

				res.json({
					msg: `Blacklist ${
						reference || findBlacklist?.reference
					} updated successfully`,
					data: newSet,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					msg: `Server: ${error.message}`,
					error: [{ msg: `Server: ${error.message}`, path: "server" }],
				});
			}
		}
	)
	.delete(
		UserAuth,
		UserActive,
		[query("blacklist", "Blacklist id is required").isMongoId()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty())
					return res.status(400).json({
						error: errors.array(),
					});
				let { blacklist } = req?.query;

				var errArr = [];

				let checkId = isValidObjectId(blacklist);

				if (!checkId)
					errArr?.push({
						msg: "Invalid blacklist id",
						path: "blacklist",
					});
				if (checkId) {
					var findBlacklist = await BlacklistModel.findById(blacklist);

					if (!findBlacklist)
						errArr.push({ msg: "Blacklist not found", path: "blacklist" });
				}

				if (errArr.length > 0)
					return ErrorResponse(res, 400, null, null, errArr);

				await BlacklistModel.findByIdAndDelete(blacklist, { new: true });

				res.json({
					msg: `Blacklist ${findBlacklist?.reference} deleted successfully`,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					msg: `Server: ${error.message}`,
					error: [{ msg: `Server: ${error.message}`, path: "server" }],
				});
			}
		}
	);

export default router;
