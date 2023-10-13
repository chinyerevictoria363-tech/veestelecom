import express from "express";
import { check, query } from "express-validator";
import {
	addWallet,
	debitWallet,
	deleteCardSaved,
	fundWallet,
	fundWalletFlutterwave,
	fundWalletMonnify,
	generateBudpayVirtualAccount,
	generateTransactionReference,
	generateVirtualAccount,
	generateWalletAccount,
	getCardSaved,
	getManualApproval,
	getWalletBalance,
	getWalletBonusHistory,
	getWalletFundingHistory,
	getWalletHistory,
	getWalletManualHistory,
	getWalletProviderStat,
	getWalletStat,
	getWalletUser,
	giveBonus,
	initiateBudpayFunding,
	initiateMonnifyFunding,
	moveBonus,
	moveCommission,
	moveReferral,
	setWalletPin,
	transferFund,
	updateManualApproval,
	verifyBudpay,
	WebhookBudpay,
	WebhookFlutterwave,
	WebhookLinkPaystack,
	WebhookMonnify,
} from "../Controllers/WalletController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";

let router = express.Router();

export const WalletGiveBonusPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "walletgivebonus",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

export const WalletDebitCreditPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "walletdebitcredit",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router.route("/").get(
	UserAuth,
	UserNonApiAuth,
	[query("type", "Wallet type is required").notEmpty()],

	getWalletHistory
);

router
	.route("/manage-wallet-provider")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,

		getWalletProviderStat
	)
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		[query("provider", "Provider type required").notEmpty()],

		getWalletFundingHistory
	);

router
	.route("/manage-paystack")
	.post(
		UserAuth,
		UserActive,
		[check("reference", "Payment reference required").notEmpty()],
		fundWallet
	);

router
	.route("/manage-budpay")
	.post(
		UserAuth,
		UserActive,
		[check("amount", "Amount required").isNumeric()],
		initiateBudpayFunding
	)
	.patch(verifyBudpay)
	.put(UserAuth, generateBudpayVirtualAccount);

router
	.route("/manage-flutterwave")
	.post(
		UserAuth,
		UserActive,
		[
			check("flw_ref", "Payment reference required").notEmpty(),
			check("transaction_id", "Payment transaction id required").notEmpty(),
			check("amount", "Amount required").isNumeric(),
		],
		fundWalletFlutterwave
	);

router
	.route("/manage-monnify")
	.post(
		UserAuth,
		UserActive,
		[check("transactionReference", "Payment reference required").notEmpty()],
		fundWalletMonnify
	)
	.put(
		UserAuth,
		UserActive,
		[check("amount", "Amount required").isNumeric()],
		initiateMonnifyFunding
	);

router
	.route("/manage-referral")
	.put(UserAuth, UserActive, UserNonApiAuth, moveReferral);

router.route("/manual-funding").get(
	UserAuth,
	UserNonApiAuth,
	UserAdminAuth,

	getWalletManualHistory
);

router.route("/manage-pending-history").get(
	UserAuth,
	UserNonApiAuth,
	UserAdminAuth,
	[query("type", "Pending history type is required").notEmpty()],

	getManualApproval
);

router
	.route("/manage-pending-history/:id")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		updateManualApproval
	);

router
	.route("/manage-bonus")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		WalletGiveBonusPermission,
		[check("amount", "Amount required").isNumeric()],
		giveBonus
	)
	.put(UserAuth, UserActive, UserNonApiAuth, moveBonus)
	.get(UserAuth, UserAdminAuth, getWalletBonusHistory);

router
	.route("/manage-commission")
	.put(UserAuth, UserActive, UserNonApiAuth, moveCommission);

router.route("/manage-wallet-balance").get(UserAuth, getWalletBalance);

router.route("/manage-wallet-stat").get(UserAuth, getWalletStat);

router
	.route("/manage-wallet-debit-user")
	.post(
		UserAuth,
		UserAdminAuth,
		WalletDebitCreditPermission,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
			check("user", "User is required").notEmpty(),
		],
		debitWallet
	);

router
	.route("/manage-wallet-pin")
	.post(UserAuth, [check("pin", "Pin is required").isNumeric()], setWalletPin)
	.put(
		UserAuth,
		[
			check("pin", "Pin is required").isNumeric(),
			check("oldPin", "Old Pin is required").isNumeric(),
		],
		setWalletPin
	);

router
	.route("/manage-wallet")
	.get(UserAuth, getWalletUser)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
		],
		transferFund
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		WalletDebitCreditPermission,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
		],
		addWallet
	)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		[check("email", "Email is required").isEmail()],
		generateWalletAccount
	);

router
	.route("/manage-card")
	.get(UserAuth, UserNonApiAuth, getCardSaved)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[query("cardId", "Valid card _id is required").isMongoId()],
		deleteCardSaved
	);

router
	.route("/generate-virtual-account")
	.post(UserAuth, UserActive, UserNonApiAuth, generateVirtualAccount);

router
	.route("/generate-wallet-reference")
	.get(UserAuth, generateTransactionReference);

router.route("/manage-webhook").post(WebhookLinkPaystack);

router.route("/manage-webhook-monnify").post(WebhookMonnify);

router.route("/manage-webhook-budpay").post(WebhookBudpay);

router.route("/manage-webhook-flutterwave").post(WebhookFlutterwave);

export default router;
