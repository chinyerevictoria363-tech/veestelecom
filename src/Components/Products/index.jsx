import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Container } from "reactstrap";
import { useParams } from "react-router-dom";
import { GlobalState } from "../../Data/Context";
import {
  BsPhone,
  BsTelephoneFill,
  BsPlugFill,
  // BsShieldCheck,
} from "react-icons/bs";
import { FaGraduationCap } from "react-icons/fa";
import { IoTvSharp } from "react-icons/io5";
import { AiOutlineSwap } from "react-icons/ai";
import { SiCoderwall } from "react-icons/si";
// import { GiRecycle } from "react-icons/gi";

export let productArr = [
  {
    name: "Airtime",
    link: "/airtime",
    color: "linear-gradient(90deg, #DE0DE2 16.14%, #880EC2 101.45%)",
    textColor: "#ffffff",
    icon: <BsTelephoneFill className="iconDash tw-text-[#0ea5e9]" />,
  },
  {
    name: "Airtime to Cash",
    link: "/converter",
    color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
    textColor: "white",
    icon: <AiOutlineSwap className="iconDash tw-text-[#8b5cf6]" />,
  },
  {
    name: "Data",
    link: "/data",
    color: "linear-gradient(90.18deg, #3199B7 -52.19%, #144468 81.92%)",
    textColor: "white",
    icon: <BsPhone className="iconDash tw-text-[#2563eb]" />,
  },
  {
    name: "Electricity bills",
    link: "/electricity-bills",
    color: "linear-gradient(90deg, #E43369 16.14%, #C20E19 101.45%)",
    textColor: "white",
    icon: <BsPlugFill className="iconDash tw-text-[#e11d48]" />,
  },
  {
    name: "Cable Subscriptions",
    link: "/tv-subscriptions",
    color: "linear-gradient(90.18deg, #6CB731 -52.19%, #0F5A16 81.92%)",
    textColor: "white",
    icon: <IoTvSharp className="iconDash tw-text-[#0ea5e9]" />,
  },
  {
    name: "Recharge Cards",
    link: "/airtime_pin",
    color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
    textColor: "white",
    icon: <SiCoderwall className="iconDash tw-text-[#22c55e]" />,
  },
  {
    name: "Education",
    link: "/education",
    color: "linear-gradient(96.86deg, #F2E553 18.88%, #FF9900 125.77%)",
    icon: <FaGraduationCap className="iconDash tw-text-[#ca8a04]" />,
  },
  // {
  // 	name: "Auto Buy",
  // 	link: "/auto-buy",
  // 	color: "linear-gradient(90deg, #F45F83 16.14%, #9E1A2A 101.45%)",
  // 	textColor: "white",
  // 	icon: <GiRecycle className="iconDash" />,
  // },
  // {
  // 	name: "Business verification",
  // 	link: "/biz",
  // 	color: "linear-gradient(96.86deg, #53F293 18.88%, #9EFF00 125.77%)",
  // 	textColor: "black",
  // 	icon: <BsShieldCheck className="iconDash" />,
  // },
];

const Products = () => {
  let { setStateName, auth, getServicesHistory } = useContext(GlobalState);

  useEffect(() => {
		setStateName("all products");
		getServicesHistory("all");
		getServicesHistory("airtime");
		getServicesHistory("airtime_pin");
		getServicesHistory("data");
		getServicesHistory("education");
		getServicesHistory("electricity");
		getServicesHistory("cables");

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

  let [state, setState] = useState([]);

  useEffect(() => {
    setState(productArr);
  }, [auth?.user]);

  let params = useParams();

  return (
    <div className="bg-white aboutScreen">
      <Container>
        <div className="row mx-0 g-2 g-md-4 py-4 py-md-5">
          {state?.map((item, i) => (
            <div className="col-6 col-md-4 productCard" key={i}>
              <Link
                to={
                  item?.link?.includes("converter")
                    ? item?.link
                    : `/${params?.page}${item?.link}`
                }
                className="d-flex align-items-center justify-content-center text2 myCursor text-decoration-none h-100 eachProduct fontReduceBig textTrunc p-2 p-md-0 py-3 py-md-0 h-100"
                style={{
                  background: item?.color,
                  borderRadius: "30px",
                  color: item?.textColor ? item?.textColor : "#000",
                }}
              >
                <span className="textTrunc fontInherit">{item?.name}</span>
              </Link>
            </div>
          ))}
        </div>
      </Container>
    </div>
  );
};

export default Products;
