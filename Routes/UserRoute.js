import express from "express";
import { check, param, query } from "express-validator";
import {
	addBankManual,
	confirmEmail2,
	deleteBankManual,
	deleteUser,
	getAllUsers,
	getBankManual,
	getReferrals,
	getUserDetails,
	getUsers,
	getUsersWalletPurchase,
	getUserTotalAmount,
	LoginUser,
	RegisterAdmin,
	RegisterUser,
	resendOtp,
	resetActivities,
	resetPasswordUser,
	suspendRestoreUser,
	switchUserAgentUser,
	updatePassword,
	updateUserLogo,
	updateUserProfile,
	validateResetOtp,
} from "../Controllers/UserController.js";
import {
	DevAuth,
	UserActive,
	UserAdminAuth,
	UserAdminManagerAuth,
	UserAuth,
	UserAuthNonNecessary,
	UserLoginTimer,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import ActivityModel from "../Models/ActivityModel.js";
import JwtToken from "../Models/JwtToken.js";
import { apiLimiter, apiLimiterTen } from "../Middlewares/RateLimiter.js";

const router = express.Router();

router
	.route("/")
	.post(
		apiLimiter,
		UserAuthNonNecessary,
		[
			check("email", "Email is required").isEmail(),
			check("telephone", "Telephone is required").isMobilePhone("any"),
			check("lastName", "Lastname required").notEmpty(),
			check("firstName", "Firstname required").notEmpty(),
			check(
				"password",
				"Password length required of minimum length of 6"
			).isLength({
				min: 6,
			}),
		],
		RegisterUser
	)
	.get(UserAuth, apiLimiterTen, getUserDetails)
	.put(UserAuth, UserNonApiAuth, apiLimiter, updateUserProfile);

router.put(
	"/update-avatar",
	UserAuth,
	UserNonApiAuth,
	apiLimiter,
	[
		check("avatar.url", "Valid Image url is required").isURL(),
		check("avatar.id", "Image ID required").notEmpty(),
	],
	updateUserLogo
);

router
	.route("/manage-manual-bank")
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiter,
		[
			check("bank_code", "Account bank name/code is required").isNumeric(),
			check("bank_name", "Account bank name/code is required").notEmpty(),
			check("account_number", "Account number is required").isNumeric(),
		],
		addBankManual
	)
	.delete(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiter,
		[query("id", "Valid id is required").isMongoId()],
		deleteBankManual
	)
	.get(UserAuth, UserNonApiAuth, apiLimiter, getBankManual);

router.put(
	"/update-password",
	UserAuth,
	UserNonApiAuth,
	apiLimiter,
	[
		check("oldPassword", "Old password required").notEmpty(),
		check("newPassword", "New password required").notEmpty(),
	],
	updatePassword
);

router
	.route("/reset-password")
	.put(
		UserLoginTimer,
		apiLimiter,
		[check("email", "Email required").isEmail()],
		resetPasswordUser
	)
	.post(
		apiLimiter,
		[
			check("otp", "Otp token required").notEmpty(),
			check(
				"password",
				"Password length required of minimum length of 6"
			).isLength({
				min: 6,
			}),
		],
		validateResetOtp
	);

router.route("/login").post(
	apiLimiter,
	UserAuthNonNecessary,
	[
		check("email", "Email/Telephone detail is required").notEmpty(),
		check(
			"password",
			"Password length required of minimum length of 6"
		).isLength({
			min: 6,
		}),
	],
	LoginUser
);

router.route("/logout").post(UserAuth, async (req, res) => {
	try {
		let newActivity = new ActivityModel({
			user: req?.user?._id,
			message: `Successful Logout`,
			reference: req?.user?._id,
			IdPath: "User",
			deviceProperties: req?.deviceInfo,
			isAdmin: req?.user?.isAdmin && req?.userAuth === "webadmin",
		});

		await newActivity?.save();

		await JwtToken.deleteMany({ user: req?.user?._id });

		res.json({ msg: "Logout successful" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
});

router.post(
	"/otp",
	apiLimiter,
	[check("otp", "Otp required").notEmpty()],
	confirmEmail2
);

router
	.route("/resend-otp")
	.patch(apiLimiter, [check("email", "Email required").isEmail()], resendOtp);

router.post(
	"/register-agent",
	DevAuth,
	apiLimiterTen,
	[
		check("email", "Email is required").isEmail(),
		check("telephone", "Telephone is required").isMobilePhone("any"),
		check("lastName", "Lastname required").notEmpty(),
		check("firstName", "Firstname required").notEmpty(),
	],
	RegisterAdmin
);

router
	.route("/manage-referral")
	.get(UserAuth, UserNonApiAuth, apiLimiterTen, getReferrals);

router
	.route("/manage-users")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[query("type", "User privilege case required").notEmpty()],
		getUsers
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		apiLimiterTen,
		[
			check("email", "Email is required").isEmail(),
			check("telephone", "Telephone is required").isMobilePhone("any"),
			check("lastName", "Lastname required").notEmpty(),
			check("firstName", "Firstname required").notEmpty(),
			check("privilege", "User type privilege required").notEmpty(),
		],
		RegisterAdmin
	);

router
	.route("/manage-users/all-users")
	.get(UserAuth, UserNonApiAuth, UserAdminAuth, apiLimiterTen, getAllUsers)
	.put(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[query("type", "User privilege case required").notEmpty()],
		getUserTotalAmount
	);

router
	.route("/manage-users/:user")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		apiLimiterTen,
		[
			query("type", "Action type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],

		getUsersWalletPurchase
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		apiLimiterTen,
		[
			query("type", "Action type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		suspendRestoreUser
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		apiLimiterTen,
		[
			query("type", "Privilege type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		switchUserAgentUser
	)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		apiLimiterTen,
		[
			query("type", "Privilege type is required").notEmpty(),
			param("user", "Valid user id is required").isMongoId(),
		],
		resetActivities
	)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAdminManagerAuth,
		apiLimiterTen,[param("user", "Valid user id is required").isMongoId()],
		deleteUser
	);

export default router;
