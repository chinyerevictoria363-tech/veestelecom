import React, { createContext, useState } from "react";
import { connect, useSelector } from "react-redux";
import { BiHomeAlt } from "react-icons/bi";
import { FaQuestionCircle } from "react-icons/fa";
import { TbActivity } from "react-icons/tb";
import { VscBellDot } from "react-icons/vsc";
import { AiOutlineSwap } from "react-icons/ai";
import { GiChart, GiWallet } from "react-icons/gi";
import { IoCardOutline } from "react-icons/io5";

import {
	loginUser,
	logoutUser,
	updatePassword,
	updateUser,
	registerUser,
} from "./Actions/AuthActions";

import { clearErrors, restoreMsg, returnErrors } from "./Reducer/ErrorReducer";

import { getReload } from "./Actions/UserActions";

import { getUseCase } from "./Reducer/UseCaseReducer";
import { getSettings } from "./Reducer/SettingsReducer";

import { manageDocumentation } from "./Reducer/SocketReducer";

import {
	getNotify,
	manageNotify,
	manageWalletPin,
	manageFaqs,
} from "./Actions/NotificationAction";
import { manageUpgrade } from "./Reducer/UseCaseReducer";

import { getActivity } from "./Reducer/BizReducer";

import {
	buyServices,
	getServicesHistory,
	manageFundWallet,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	converterServices,
	manageFundWalletPaystack,
	getReferrals,
} from "./Actions/GeneralAction";

import { getCategory, getBiller, getProducts } from "./Actions/ProviderAction";
import { BsCodeSlash } from "react-icons/bs";

export const GlobalState = createContext();

const DataProvider = ({
	children,
	clearErrors,
	restoreMsg,
	returnErrors,
	loginUser,
	logoutUser,
	updatePassword,
	updateUser,
	registerUser,
	getCategory,
	getBiller,
	getProducts,
	getReload,
	buyServices,
	converterServices,
	getUseCase,
	getSettings,
	getNotify,
	manageNotify,
	getServicesHistory,
	manageFundWallet,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	manageFundWalletPaystack,
	manageUpgrade,
	getReferrals,
	manageWalletPin,
	manageDocumentation,
	manageFaqs,
	getActivity,
}) => {
	const {
		auth,
		errors,
		settings,
		notifications,
		success,
		category,
		biller,
		products,
		data,
		usecase,
		upgrade,
		network,
		transactions,
		wallet,
		bonus,
		commission,
		airtimes,
		converter,
		electricity,
		cables,
		activity,
		airtimes_pin,
		education,
		referral,
		stat,
		faqs,
		documentation,
	} = useSelector(state => state);

	let [stateName, setStateName] = useState("");

	let numberWithCommas = (x, a) => {
		if (!x) return;
		return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, a ? a : ",");
	};

	let nairaSign = <span className="fontInherit">&#8358;</span>;
	let nairaSignNeutral = "₦";

	let sidebarList = [
		{
			name: "Dashboard",
			url: "/dashboard",
			icon: <BiHomeAlt className="icon" size={24} />,
		},
		{
			name: "Transactions",
			url: "/transactions",
			icon: <GiChart className="icon" size={24} />,
		},
		{
			name: "Products",
			url: "/products",
			icon: <IoCardOutline className="icon" size={24} />,
		},
		{
			name: "Converter",
			url: "/converter",
			icon: <AiOutlineSwap className="icon" size={24} />,
		},
		{
			name: "Notification",
			url: "/notifications",
			icon: <VscBellDot className="icon" size={24} />,
		},
		{
			name: "Wallet",
			url: "/wallets",
			icon: <GiWallet className="icon" size={24} />,
		},
		{
			name: "Faqs",
			url: "/faqs",
			icon: <FaQuestionCircle className="icon" size={24} />,
		},
		{
			name: "Activity",
			url: "/activities",
			icon: <TbActivity className="icon" size={24} />,
		},
		{
			name: "Api Documentation",
			url: "/documentation",
			icon: <BsCodeSlash className="icon" size={24} />,
		},
	];

	const state = {
		numberWithCommas,
		sidebarList,
		stateName,
		setStateName,
		nairaSign,
		nairaSignNeutral,
		auth,
		loginUser,
		logoutUser,
		errors,
		clearErrors,
		settings,
		updateUser,
		registerUser,
		notifications,
		success,
		restoreMsg,
		returnErrors,
		updatePassword,
		category,
		getCategory,
		biller,
		getBiller,
		products,
		getProducts,
		data,
		usecase,
		upgrade,
		network,
		transactions,
		wallet,
		getReload,
		buyServices,
		bonus,
		commission,
		airtimes,
		converter,
		electricity,
		converterServices,
		cables,
		getUseCase,
		getSettings,
		activity,
		getNotify,
		manageNotify,
		getServicesHistory,
		manageFundWallet,
		getWalletHistory,
		manageWallet,
		manageFundWalletFlutterwave,
		generateVirtual,
		getCards,
		manageFundWalletPaystack,
		airtimes_pin,
		education,
		manageUpgrade,
		referral,
		getReferrals,
		stat,
		faqs,
		manageWalletPin,
		documentation,
		manageDocumentation,
		manageFaqs,
		getActivity,
	};

	return <GlobalState.Provider value={state}>{children}</GlobalState.Provider>;
};

export default connect(null, {
	loginUser,
	clearErrors,
	logoutUser,
	updateUser,
	registerUser,
	restoreMsg,
	returnErrors,
	updatePassword,
	getCategory,
	getBiller,
	getProducts,
	getReload,
	buyServices,
	converterServices,
	getUseCase,
	getSettings,
	getNotify,
	manageNotify,
	getServicesHistory,
	manageFundWallet,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	manageFundWalletPaystack,
	manageUpgrade,
	getReferrals,
	manageWalletPin,
	manageDocumentation,
	manageFaqs,
	getActivity,
})(DataProvider);
