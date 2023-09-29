import express from "express";
import {
	UserAdminAuth,
	UserAdminDevAuth,
	UserAuth,
	isValidObjectId,
} from "../Middlewares/Auth.js";
import PermissionModel from "../Models/PermissionModel.js";
import { check, query, validationResult } from "express-validator";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import UserModel from "../Models/UserModel.js";
import ActivityModel from "../Models/ActivityModel.js";

const router = express.Router();
export let valueArr = ["disable", "enable"],
	sizes = ["MB", "GB", "TB"];

router
	.route("/")
	.get(UserAuth, UserAdminAuth, async (req, res) => {
		try {
			let find = {};

			let permission = await PermissionModel.find(find);
			res.json({ msg: "Permission retrieved successfully", data: permission });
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
		UserAdminDevAuth,
		[
			check("name", "Permission name is required").notEmpty(),
			check("slug", "Permission slug is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { name, slug } = req?.body;

				let findOne = await PermissionModel.findOne({
					name: name?.toLowerCase(),
				});

				if (findOne) return ErrorResponse(res, 400, "Permission exist", "name");

				let findOneSlug = await PermissionModel.findOne({
					slug: slug?.toLowerCase(),
				});

				if (findOneSlug)
					return ErrorResponse(res, 400, "Permission exist", "slug");

				let newPermission = new PermissionModel({
					name: name?.toLowerCase(),
					slug: slug?.toLowerCase(),
				});

				await newPermission.save();

				let returnPermission = await PermissionModel.findById(
					newPermission?._id
				);

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `created Permission ${returnPermission?.name}`,
					domain: req?.userDomain,
					reference: newPermission?._id,
					IdPath: "Permission",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `Permission ${returnPermission?.name}  created successfully`,
					data: returnPermission,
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
		UserAdminDevAuth,
		[
			check("permission", "Permissions required").isArray(),
			check("user", "Permission User id is required").isMongoId(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}

				let { permission, user } = req?.body;

				let checkId = isValidObjectId(user);
				if (!checkId) {
					return ErrorResponse(res, 400, "User not found", "user");
				}

				let checkUser = await UserModel.findById(user);
				if (!checkUser) {
					return ErrorResponse(res, 404, "User not found", "user");
				}

				for (let p = 0; p < permission.length; p++) {
					await PermissionModel.findByIdAndUpdate(permission?.[p]?._id, {
						user: permission?.[p]?.user,
					});
				}

				let returnPermission = await PermissionModel.find();

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `updated Permission for ${checkUser?.privilege} ${checkUser?.lastName} ${checkUser?.firstName}`,
					domain: req?.userDomain,
					reference: user,
					IdPath: "User",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${newActivity?.message} successfully`,
					data: returnPermission,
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
		UserAdminAuth,
		UserAdminDevAuth,
		[
			query("permission", "Permission id is required").isMongoId(),
			check("name", "Name is required").notEmpty(),
		],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { permission } = req?.query,
					{ name } = req?.body;

				let checkId = isValidObjectId(permission);
				if (!checkId) {
					return ErrorResponse(res, 400, "Permission not found", "permission");
				}

				let checkPermission = await PermissionModel.findById(permission);
				if (!checkPermission) {
					return ErrorResponse(res, 404, "Permission not found", "permission");
				}

				await PermissionModel.findByIdAndUpdate(permission, {
					name: name || checkPermission?.name,
				});

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `updated Permission ${checkPermission?.name} title`,
					domain: req?.userDomain,
					reference: permission,
					IdPath: "Permission",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${checkPermission?.name}  deleted successfully`,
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
		UserAdminDevAuth,
		[query("permission", "Permission id is required").isMongoId()],
		async (req, res) => {
			try {
				let errors = validationResult(req);
				if (!errors.isEmpty()) {
					return res.status(400).json({
						error: errors.array(),
					});
				}
				let { permission } = req?.query;

				let checkId = isValidObjectId(permission);
				if (!checkId) {
					return ErrorResponse(res, 400, "Permission not found", "permission");
				}

				let checkPermission = await PermissionModel.findById(permission);
				if (!checkPermission) {
					return ErrorResponse(res, 404, "Permission not found", "permission");
				}

				await PermissionModel.findByIdAndDelete(permission);

				let newActivity = new ActivityModel({
					user: req?.user?._id,
					message: `deleted Permission ${checkPermission?.name}`,
					domain: req?.userDomain,
					reference: permission,
					IdPath: "Permission",
					deviceProperties: req?.deviceInfo,
				});

				await newActivity?.save();

				res.json({
					msg: `${checkPermission?.name}  deleted successfully`,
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
