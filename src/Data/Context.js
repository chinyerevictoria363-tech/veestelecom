import React, { createContext, useState } from "react";
import { connect, useSelector } from "react-redux";
import { BiHomeAlt } from "react-icons/bi";
import { TbActivity } from "react-icons/tb";
import { TbUsers } from "react-icons/tb";
import { VscBellDot } from "react-icons/vsc";
import { AiOutlineSwap } from "react-icons/ai";
import { GiChart, GiWallet } from "react-icons/gi";
import { IoCardOutline } from "react-icons/io5";
// import { CiTimer } from "react-icons/ci";
import { FiSliders } from "react-icons/fi";
import { MdContentPaste } from "react-icons/md";
import { CgController } from "react-icons/cg";
import {
	RiFindReplaceLine,
	//  RiAdminFill
} from "react-icons/ri";

import {
	loginUser,
	logoutUser,
	updatePassword,
	updateUser,
} from "./Actions/AuthActions";

import { clearErrors, restoreMsg, returnErrors } from "./Reducer/ErrorReducer";

import {
	getDataBundle,
	manageDataBundle,
	manageElectricityBundle,
	getElectricityBundle,
	manageCables,
} from "./Actions/DataActions";

import {
	getReload,
	manageUserActiveness,
	manageUserPrivilege,
	getUserPrivileges,
} from "./Actions/UserActions";

import { getUseCase } from "./Reducer/UseCaseReducer";
import { getSettings } from "./Reducer/SettingsReducer";

import {
	getNotificationsTo,
	getNotificationsFrom,
	readNotification,
	sendNotification,
	getNotificationsUser,
	manageSlider,
} from "./Actions/NotificationAction";

import {
	buyServices,
	getServicesHistory,
	manageFundWallet,
	getManualBonusHistory,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	getDataHistory,
	converterServices,
	manageFundWalletPaystack,
	manageTransaction,
	manualTransactions,
	manualDirectDebit,
	getServicesHistoryPending,
} from "./Actions/GeneralAction";
import {
	socketProfile,
	socketOnline,
	socketTransaction,
} from "./Reducer/SocketReducer";

import {
	getCategory,
	manageCategory,
	getBiller,
	manageBiller,
	getProducts,
	manageProducts,
	toggleAvailabilty,
	manageNetwork,
	findProviderStat,
	getBillerFunding,
	getChoosenServices,
	getRpiData,
	getOgdams,
	getRingo,
	getMcd,
	getDataTransactionStat,
	getProviderStat,
	getHonourworld,
	getHusmoBalance,
} from "./Actions/ProviderAction";

export const GlobalState = createContext();

const DataProvider = ({
	children,
	clearErrors,
	restoreMsg,
	returnErrors,
	loginUser,
	logoutUser,
	manageUserActiveness,
	updatePassword,
	updateUser,
	getDataBundle,
	manageDataBundle,
	getCategory,
	manageCategory,
	getBiller,
	manageBiller,
	getProducts,
	manageProducts,
	toggleAvailabilty,
	manageSlider,
	getReload,
	manageUserPrivilege,
	getUserPrivileges,
	buyServices,
	socketProfile,
	socketOnline,
	manageElectricityBundle,
	getElectricityBundle,
	manageCables,
	manageNetwork,
	findProviderStat,
	getBillerFunding,
	converterServices,
	getUseCase,
	getSettings,
	getNotificationsTo,
	getNotificationsFrom,
	readNotification,
	sendNotification,
	getNotificationsUser,
	socketTransaction,
	getServicesHistory,
	manageFundWallet,
	getManualBonusHistory,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	getDataHistory,
	manageFundWalletPaystack,
	getChoosenServices,
	getRpiData,
	getOgdams,
	getRingo,
	getMcd,
	getDataTransactionStat,
	getProviderStat,
	manageTransaction,
	manualTransactions,
	manualDirectDebit,
	getHonourworld,
	getHusmoBalance,
	getServicesHistoryPending,
}) => {
	const {
		auth,
		errors,
		settings,
		notifications,
		success,
		sliders,
		employees,
		admins,
		activesuspended,
		chosen,
		rpi,
		ringo,
		ogdams,
		dataBundle,
		category,
		biller,
		products,
		data,
		usecase,
		upgrade,
		network,
		transactions,
		wallet,
		user,
		superadmin,
		manager,
		accountant,
		marketer,
		developer,
		reseller,
		topuser,
		allUsers,
		bonus,
		commission,
		airtimes,
		converter,
		socket,
		electricity,
		electricityBundle,
		biz,
		mcd,
		cables,
		cablesBundle,
		activity,
		stat,
		husmo,
		honourworld,
		pendings,
		airtimes_pin,
	} = useSelector(state => state);

	let [stateName, setStateName] = useState("");

	let numberWithCommas = (x, a) => {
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
			name: "Users",
			url: "/users",
			icon: <TbUsers className="icon" size={24} />,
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
		// {
		// 	name: "Employee",
		// 	url: "/administration",
		// 	icon: <RiAdminFill className="icon" size={24} />,
		// },
		{
			name: "Switcher",
			url: "/switchers",
			icon: <RiFindReplaceLine className="icon" size={24} />,
		},
		// {
		// 	name: "Reports",
		// 	url: "/reports",
		// 	icon: <CiTimer className="icon" size={24} />,
		// },
		// {
		// 	name: "Bundles",
		// 	url: "/bundles",
		// 	icon: <BsBoxSeam className="icon" size={24} />,
		// },
		{
			name: "Slider",
			url: "/sliders",
			icon: <FiSliders className="icon" size={24} />,
		},
		{
			name: "Control",
			url: "/controls",
			icon: <CgController className="icon" size={24} />,
		},
		{
			name: "Inventory",
			url: "/inventory",
			icon: <MdContentPaste className="icon" size={24} />,
		},
		{
			name: "Activity",
			url: "/activities",
			icon: <TbActivity className="icon" size={24} />,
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

		notifications,

		success,
		restoreMsg,
		returnErrors,

		sliders,
		manageSlider,

		employees,
		admins,
		activesuspended,
		chosen,
		rpi,
		ringo,
		ogdams,
		updatePassword,
		dataBundle,
		getDataBundle,
		manageDataBundle,

		category,
		getCategory,
		manageCategory,

		biller,
		getBiller,
		manageBiller,

		products,
		getProducts,
		manageProducts,
		toggleAvailabilty,

		data,
		usecase,
		upgrade,
		network,
		transactions,
		wallet,

		user,
		superadmin,
		manager,
		accountant,
		marketer,
		developer,
		reseller,
		topuser,

		getReload,
		allUsers,
		manageUserActiveness,
		manageUserPrivilege,
		getUserPrivileges,
		buyServices,

		bonus,
		commission,
		airtimes,
		converter,
		airtimes_pin,

		socket,
		socketProfile,
		socketOnline,

		electricity,
		electricityBundle,
		manageElectricityBundle,
		getElectricityBundle,
		manageCables,
		manageNetwork,
		findProviderStat,
		getBillerFunding,
		converterServices,
		biz,
		mcd,
		husmo,
		honourworld,

		cables,
		getUseCase,
		getSettings,
		cablesBundle,
		activity,

		getNotificationsTo,
		getNotificationsFrom,
		readNotification,
		sendNotification,
		getNotificationsUser,
		socketTransaction,

		stat,
		getServicesHistory,
		manageFundWallet,
		getManualBonusHistory,
		getWalletHistory,
		manageWallet,
		manageFundWalletFlutterwave,
		generateVirtual,
		getCards,
		getDataHistory,
		manageFundWalletPaystack,

		getChoosenServices,
		getRpiData,
		getOgdams,
		getRingo,
		getMcd,
		getDataTransactionStat,
		getProviderStat,
		manageTransaction,
		manualTransactions,
		manualDirectDebit,
		getHonourworld,
		getHusmoBalance,
		getServicesHistoryPending,
		pendings,
	};

	return <GlobalState.Provider value={state}>{children}</GlobalState.Provider>;
};

export default connect(null, {
	loginUser,
	clearErrors,
	logoutUser,
	updateUser,
	restoreMsg,
	returnErrors,
	updatePassword,
	getDataBundle,
	manageDataBundle,
	getCategory,
	manageCategory,
	getBiller,
	manageBiller,
	getProducts,
	manageProducts,
	toggleAvailabilty,
	manageSlider,
	getReload,
	manageUserActiveness,
	manageUserPrivilege,
	getUserPrivileges,
	buyServices,
	socketProfile,
	socketOnline,
	manageElectricityBundle,
	getElectricityBundle,
	manageCables,
	manageNetwork,
	findProviderStat,
	getBillerFunding,
	converterServices,
	getUseCase,
	getSettings,
	getNotificationsTo,
	getNotificationsFrom,
	readNotification,
	sendNotification,
	getNotificationsUser,
	socketTransaction,
	getServicesHistory,
	manageFundWallet,
	getManualBonusHistory,
	getWalletHistory,
	manageWallet,
	manageFundWalletFlutterwave,
	generateVirtual,
	getCards,
	getDataHistory,
	manageFundWalletPaystack,
	getChoosenServices,
	getRpiData,
	getOgdams,
	getRingo,
	getMcd,
	getDataTransactionStat,
	getProviderStat,
	manageTransaction,
	manualTransactions,
	manualDirectDebit,
	getHonourworld,
	getHusmoBalance,
	getServicesHistoryPending,
})(DataProvider);
