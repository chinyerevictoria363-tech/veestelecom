import Button from "../components/button/button";
import Card from "../components/card/card";
import Benefits from "../components/benefits/benefits";

import benefitsBg from "../assets/img/benefits-bg.png";
import footerBg from "../assets/img/footer-bg.jpeg";

import FormatQuoteIcon from "@mui/icons-material/FormatQuote";
import Navigation from "../components/navigation/navigation";
import { Link } from "react-router-dom";
import { FaPhone } from "react-icons/fa";
import { MdEmail, MdLocationOn } from "react-icons/md";

const Home = () => {
  return (
    <div className="">
      <header className="tw-relative">
        <div className="tw-absolute tw-bg-main tw-inset-0 tw-opacity-20"></div>
        <Navigation />

        <div className="tw-container tw-mx-auto tw-px-4 tw-pt-40 md:tw-pt-20">
          <div className="tw-grid md:tw-grid-cols-2 tw-gap-12">
            <div
              data-aos="zoom-in"
              data-aos-duration="3000"
              className="tw-self-center tw-max-w-md"
            >
              <p className="tw-font-bold tw-text-4xl">
                WELCOME TO SPIKEMOBILE!
              </p>
              <p className="tw-mt-8">
                A technology platform that offers you best quality and
                affordable telecom services right from the comfort of your home
                or office.
              </p>
              <div className="tw-mt-8">
                <Button />
              </div>
            </div>
            <div
              data-aos="fade-left"
              data-aos-easing="linear"
              data-aos-duration="1500"
            >
              <img
                src={require("../assets/img/hero.png")}
                alt="Hero of a girl in yelloshirt pressing her phone"
              />
            </div>
          </div>
        </div>
      </header>
      <section className="tw-bg-main tw-py-4">
        <div className="tw-flex tw-items-center tw-justify-center tw-gap-20">
          <div className="tw-flex tw-items-center tw-gap-4 tw-text-white">
            <img
              src={require("../assets/img/icon-1.png")}
              alt="icon1"
              className="tw-h-5"
            />
            <span>
              <p className="tw-text-md tw-mb-1 tw-font-medium">1200+</p>
              <p className="tw-text-xs">Premium Products</p>
            </span>
          </div>
          <div className="tw-flex tw-items-center tw-gap-4 tw-text-white">
            <img
              src={require("../assets/img/icon-2.png")}
              alt="icon2"
              className="tw-h-5"
            />
            <span>
              <p className="tw-text-md tw-mb-1 tw-font-medium">4500+</p>
              <p className="tw-text-xs">Happy Customer</p>
            </span>
          </div>
          <div className="tw-flex tw-items-center tw-gap-4 tw-text-white">
            <img
              src={require("../assets/img/icon3.png")}
              alt="icon"
              className="tw-h-5"
            />
            <span>
              <p className="tw-text-md tw-mb-1 tw-font-medium">240+</p>
              <p className="tw-text-xs">Award Winning</p>
            </span>
          </div>
        </div>
      </section>
      <section id="services" className="tw-bg-secondary tw-p-10">
        <p className="tw-text-2xl tw-font-bold tw-text-center">
          Our services Especially for you
        </p>
        <div className="tw-container tw-mx-auto">
          <div className="tw-grid md:tw-grid-cols-3 tw-gap-x-8 tw-gap-y-10 tw-mt-10">
            <Card
              img="ico-1.png"
              title="Data Services"
              text="Enjoy internet browsing always with our attractive data rates. Start your data reselling business with us today and enjoy profitable discounts for all networks."
            />
            <Card
              img="ico-2.png"
              title="Airtime Services"
              text="Making an online recharge has become very easy, fast and safe on Spikemobile... We offer instant recharge of Airtime with discounts for all networks."
            />
            <Card
              img="ico-3.png"
              title="Electricity"
              text="We offer fast recharge of prepared meter with instant token delivery. E.g PHEDC, EKEDC IKEDC, AEDC e.t.c."
            />
            <Card
              img="ico-4.png"
              title="Education"
              text="Generate WAEC and NECO Result Checker PINs and Tokens at unbeatable prices"
            />
            <Card
              img="ico-5.png"
              title="Tv Subscription"
              text="Instantly activate cable TV subscriptions such as DStv, GOtv and Startimes with favourable discounts."
            />
            <Card
              img="ico-6.png"
              title="Recharge Card Printing"
              text="Print recharge cards of all networks in your desired business name"
            />
            <Card
              img="ico-6.png"
              title="Airtime 2 Cash"
              text="Convert excess MTN, GLO, AIRTEL and 9MOBILE Airtime to Cash at Superb rates."
            />
          </div>
        </div>
      </section>
      <section
        id="about"
        className="tw-px-8 tw-py-20"
        style={{ background: `url(${benefitsBg})`, backgroundSize: "cover" }}
      >
        <div className="tw-container tw-mx-auto">
          <div className="tw-grid md:tw-grid-cols-2 tw-gap-10">
            <div
              data-aos="fade-right"
              data-aos-easing="linear"
              data-aos-duration="1500"
            >
              <img
                src={require("../assets/img/benefits-hero.png")}
                className="tw-h-[300px] md:tw-h-[500px] tw-mx-auto"
                alt="benfits"
              />
            </div>
            <div className="tw-text-white">
              <p
                data-aos="zoom-in-up"
                data-aos-duration="2000"
                className="tw-font-bold tw-text-4xl"
              >
                Benefits we <br /> Offer to you
              </p>
              <p
                data-aos="zoom-in-up"
                data-aos-duration="2000"
                className="tw-mt-8"
              >
                Join our network of outstanding entrepreneurs partnering with
                SPIKEMOBILE. Bring our 'easy-payments' experience closer to your
                home or office and earn a commission for every transaction you
                perform for yourself or customers.
              </p>
              <div className="tw-py-8">
                <Benefits title="Recharge and Earn!" />
                <Benefits title="Buy and Earn!" />
                <Benefits title="Sell and Earn!" />
                <Benefits title="Refer and Earn!" />
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="tw-bg-secondary tw-py-12 px-4">
        <div data-aos="zoom-in-up" data-aos-duration="2000" className="">
          <p className="tw-text-center tw-font-medium tw-text-lg">
            Got a question? We're here to help! Contact our customer service
            team and <br /> we'll get back to you as soon as possible.
          </p>
          <div className="tw-flex tw-items-center tw-justify-center tw-gap-12 tw-mt-8 tw-text-[#4285F4] tw-text-xs">
            <span>08126203500</span>
            <span>spikemobile4real@gmail.com</span>
          </div>
        </div>
      </section>
      <section className="tw-bg-[#BAD7F2]">
        <div className="tw-container tw-mx-auto tw-px-4">
          <div className="tw-grid md:tw-grid-cols-2 tw-gap-10">
            <div className="tw-self-center tw-py-8">
              <p
                data-aos="zoom-in-up"
                data-aos-duration="2000"
                className="tw-text-main tw-text-3xl tw-font-bold"
              >
                Deal of the day
              </p>
              <p
                data-aos="zoom-in-up"
                data-aos-duration="2000"
                className="tw-max-w-lg tw-mt-4"
              >
                Join our Reseller team where we expose you to the hidden wealth
                in telecommunication industry
              </p>
              {/* <div
                data-aos="zoom-in-up"
                data-aos-duration="2000"
                className="tw-flex tw-items-center tw-gap-10 tw-my-8"
              >
                <div className="tw-bg-main tw-text-white tw-w-16 tw-h-16 tw-flex tw-flex-col tw-items-center tw-justify-center">
                  <p className="tw-font-bold tw-text-lg">01</p>
                  <p className="tw-text-sm tw-font-light">Day</p>
                </div>
                <div className="tw-bg-main tw-text-white tw-w-16 tw-h-16 tw-flex tw-flex-col tw-items-center tw-justify-center">
                  <p className="tw-font-bold tw-text-lg">09</p>
                  <p className="tw-text-sm tw-font-light">Hour</p>
                </div>
                <div className="tw-bg-main tw-text-white tw-w-16 tw-h-16 tw-flex tw-flex-col tw-items-center tw-justify-center">
                  <p className="tw-font-bold tw-text-lg">09</p>
                  <p className="tw-text-sm tw-font-light">Minute</p>
                </div>
              </div> */}
              <div data-aos="zoom-in-up" data-aos-duration="2000">
                <a href="https://wa.link/2psxt6">
                  <Button />
                </a>
              </div>
            </div>
            <div
              data-aos="fade-left"
              data-aos-easing="linear"
              data-aos-duration="1500"
            >
              <img
                src={require("../assets/img/deal-hero.png")}
                className="tw-h-[350px] tw-mx-auto"
                alt="deals"
              />
            </div>
          </div>
        </div>
      </section>
      <section className="tw-my-20">
        <div
          data-aos="zoom-in-up"
          data-aos-duration="2000"
          className="tw-max-w-lg tw-mx-auto tw-flex tw-items-top tw-gap-10"
        >
          <div className="-tw-mt-10">
            <FormatQuoteIcon
              style={{ fontSize: "80px" }}
              className="tw-rotate-180 tw-text-main"
            />
          </div>
          <div>
            <p className="tw-text-2xl tw-font-light">
              I enjoy excellent customer service and affordable telecom services
              with swift delivery daily while using this platform. If you ever
              think of making more profits in your data reselling business,
              think of SPIKEMOBILE.
            </p>
            <div className="tw-flex tw-gap-8 tw-items-center tw-mt-10">
              <img
                src={require("../assets/img/customer.png")}
                className="tw-h-12"
                alt="customer"
              />
              <div>
                <p className="tw-text-lg">James Jackson</p>
                <p className="tw-text-xs">Entrepreneur</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <footer
        style={{
          background: `url(${footerBg}) bottom`,
          backgroundSize: "cover",
        }}
        className="tw-pt-32 tw-pb-8 tw-px-4"
      >
        <div className="tw-container tw-mx-auto">
          <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-8 tw-gap-8">
            <div className="tw-col-span-2 md:tw-col-span-4 tw-text-white">
              <Link to="/" className="">
                <img
                  src={process.env.REACT_APP_IMAGE_URL}
                  alt={`logo ${process.env.REACT_APP_NAME}`}
                  className="logo logo-height logo2 me-1 rounded10"
                />
              </Link>
              <p className="tw-max-w-lg tw-my-4 tw-text-sm tw-leading-loose">
                <b>BE YOUR OWN BOSS!</b>
                <br />
                Own a VTU website like ours and carry out your business swiftly,
                you can start reselling by having access to all our services
                such as: DATA BUNDLES, AIRTIME VTU, BULK SMS, AIRTIME TO CASH,
                CABLE TV SUBSCRIPTIONS, ELECTRICITY BILLS PAYMENT, DATA CARDS,
                RECHARGE CARDS PRINTING etc at affordable prices. Interested?
                WHATSAPP 08126203500
              </p>
              <div>socials</div>
            </div>
            {/* <div className="">
              <ul className="tw-text-white tw-p-0">
                <li className="tw-font-medium tw-text-xl tw-mb-6">About</li>
                <li className="tw-text-xs tw-font-normal tw-mb-2">Services</li>
                <li className="tw-text-xs tw-font-normal tw-mb-2">
                  Contact Us
                </li>
              </ul>
            </div>
            <div className="">
              <ul className="tw-text-white tw-p-0">
                <li className="tw-font-medium tw-text-xl tw-mb-6">Support</li>
                <li className="tw-text-xs tw-font-normal tw-mb-2">FAQs</li>
                <li className="tw-text-xs tw-font-normal tw-mb-2">Blog</li>
              </ul>
            </div> */}
            <div className="tw-w-full">
              <ul className="tw-text-white tw-p-0">
                <li className="tw-font-medium tw-text-xl tw-mb-6">Contact</li>
                <li className="tw-text-xs tw-font-normal tw-mb-4 tw-flex tw-items-center tw-gap-2">
                  <span>
                    <FaPhone />
                  </span>{" "}
                  <span>08126203500</span>
                </li>
                <li className="tw-text-xs tw-font-normal tw-mb-4 tw-flex tw-items-center tw-gap-2">
                  <span>
                    <MdEmail />
                  </span>
                  <span>spikemobile4real@gmail.com</span>
                </li>
                <li className="tw-text-xs tw-font-normal tw-mb-4 tw-flex tw-items-center tw-gap-2">
                  <span>
                    <MdLocationOn />
                  </span>
                  <span>
                    Elijiji Estate, Port Hacourt, Rivers State, Nigeria
                  </span>
                </li>
              </ul>
            </div>
          </div>
          <div>
            <p className="tw-text-white tw-text-center tw-text-xs tw-mt-8">
              Copyright @ {process.env.REACT_APP_NAME} 2023. All Rights
              Reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
