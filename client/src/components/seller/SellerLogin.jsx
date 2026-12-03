import React, { useEffect, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';

const SellerLogin = () => {
  const { isSeller, setIsSeller, navigate, axios } = useAppContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    try {
      const { data } = await axios.post('/api/seller/login', { email, password });
      if (data.success) {
        setIsSeller(true);
        navigate('/seller');
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data } = await axios.get('/api/seller/is-auth');
        if (data.success) {
          setIsSeller(true);
          navigate('/seller');
        } else {
          setIsSeller(false);
        }
      } catch {
        setIsSeller(false);
      }
    };
    checkAuth();
  }, [axios, navigate, setIsSeller]);

  if (isSeller) return null;

  return (
    <>
      
      <button
        onClick={() => navigate('/')}
        className="absolute left-4 top-4 z-50 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-light sm:left-6 sm:top-6"
      >
        <ArrowLeft size={17} aria-hidden="true" /> Back
      </button>

      
      <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-20">
        <form
          onSubmit={onSubmitHandler}
          className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-xl sm:p-8"
        >
          
          <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">
            <span className="text-primary">Seller</span> Login
          </h2>

          <p className="text-xs text-gray-500 text-center mb-6">
            For testing: <b>admin@example.com</b> / <b>12345</b>
          </p>

          
          <div className="mb-4">
            <label className="block text-gray-700 font-medium mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-primary focus:ring-2 focus:ring-primary/40"
              required
            />
          </div>

          
          <div className="mb-6">
            <label className="block text-gray-700 font-medium mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-primary focus:ring-2 focus:ring-primary/40"
              required
            />
          </div>

          
          <button
            type="submit"
            className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-primary-light"
          >
            Login
          </button>
        </form>
      </div>
    </>
  );
};

export default SellerLogin;
