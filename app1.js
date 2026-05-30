const API="http://localhost:3000/api";
const msg=document.getElementById("msg");
const formArea=document.getElementById("formArea");
const title=document.getElementById("formTitle");

window.onload=showLogin;

function showMessage(text,type){
  msg.innerText=text;
  msg.className=type;
}

//////////////////////////////////////////////////////
// LOGIN FORM
//////////////////////////////////////////////////////

function showLogin(){
  title.innerText="Login";
  formArea.innerHTML=`
    <input id="user" placeholder="Username">
    <input id="pass" type="password" placeholder="Password">
    <button class="primary" onclick="login()">Login</button>
  `;
}

async function login(){
  const username=document.getElementById("user").value;
  const password=document.getElementById("pass").value;

  if(!username||!password){
    showMessage("Enter username and password","error");
    return;
  }

  try{
    const res=await fetch(API+"/auth/login",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({username,password})
    });

    const data=await res.json();

    if(res.ok){
      localStorage.setItem("token",data.token);
      localStorage.setItem("username",data.user.username);
      localStorage.setItem("role",data.user.role);
      showMessage("Login successful! Redirecting...","success");
      setTimeout(()=>window.location.href="index.html",800);
    }else{
      showMessage(data.message,"error");
    }
  }catch{
    showMessage("Server error","error");
  }
}



//////////////////////////////////////////////////////
// REGISTER FORM  (INSERT INTO ORACLE app_users)
//////////////////////////////////////////////////////

function showRegister(){
  title.innerText="Create User";
  formArea.innerHTML=`
    <input id="regUser" placeholder="Username">
    <input id="regEmail" placeholder="Email">
    <input id="regPass" type="password" placeholder="Password">
    <select id="regRole">
      <option value="VIEWER">VIEWER</option>
      <option value="OPERATOR">OPERATOR</option>
      <option value="ADMIN">ADMIN</option>
    </select>
    <button class="primary" onclick="register()">Register</button>
  `;
}

async function register(){
  const username=regUser.value;
  const email=regEmail.value;
  const password=regPass.value;
  const role=regRole.value;

  if(!username||!email||!password){
    showMessage("Fill all fields","error");
    return;
  }

  const res=await fetch(API+"/auth/register",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({username,email,password,role})
  });

  const data=await res.json();

  if(res.ok){
    showMessage("User created successfully","success");
    showLogin();
  }else{
    showMessage(data.message,"error");
  }
}

//////////////////////////////////////////////////////
// FORGOT PASSWORD (UPDATE Oracle app_users)
//////////////////////////////////////////////////////

function showForgot(){
  title.innerText="Reset Password";
  formArea.innerHTML=`
    <input id="fpEmail" placeholder="Registered Email">
    <input id="fpPass" type="password" placeholder="New Password">
    <button class="primary" onclick="resetPassword()">Reset Password</button>
  `;
}

async function resetPassword(){
  const email=fpEmail.value;
  const password=fpPass.value;

  if(!email||!password){
    showMessage("Fill all fields","error");
    return;
  }

  const res=await fetch(API+"/auth/reset-password",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({email,password})
  });

  const data=await res.json();

  if(res.ok){
    showMessage("Password reset successful","success");
    showLogin();
  }else{
    showMessage(data.message,"error");
  }
}