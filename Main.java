package in.washconnect.mobile;
import android.app.Activity;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import android.widget.*;
import android.view.View;
import android.graphics.Color;

public class Main extends Activity {
 private static final String DEFAULT_SITE="https://washconnect-akash.vercel.app";
 private WebView web;
 public void onCreate(android.os.Bundle state){
  super.onCreate(state);
  String site=getPreferences(0).getString("site",DEFAULT_SITE);
  if(site.isEmpty()) setup(); else open(site);
 }
 private void setup(){
  LinearLayout panel=new LinearLayout(this);
  panel.setOrientation(LinearLayout.VERTICAL);
  panel.setPadding(48,100,48,48);
  panel.setBackgroundColor(Color.WHITE);
  TextView label=new TextView(this);
  label.setText("WashConnect\n\nEnter the verified Vercel address from your administrator. Only connect to a site you trust.");
  label.setTextSize(19);
  label.setTextColor(Color.rgb(9,40,69));
  panel.addView(label);
  final EditText address=new EditText(this);
  address.setHint("https://…vercel.app");
  address.setSingleLine(true);
  address.setText(getPreferences(0).getString("site",DEFAULT_SITE));
  panel.addView(address);
  Button button=new Button(this);
  button.setText("Connect");
  panel.addView(button);
  button.setOnClickListener(new View.OnClickListener(){
   public void onClick(View v){
    String site=address.getText().toString().trim().toLowerCase(java.util.Locale.US);
    if(!site.matches("https://[a-z0-9-]+[.]vercel[.]app/?")){
     address.setError("Use the HTTPS Vercel deployment address");return;
    }
    open(site.replaceAll("/$",""));
   }
  });
  setContentView(panel);
 }
 private void open(final String site){
  getPreferences(0).edit().putString("site",site).apply();
  web=new WebView(this);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.setWebChromeClient(new WebChromeClient());
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,String url){
    if(url.startsWith(site+"/"))return false;
    if(url.startsWith("https://www.google.com/maps/"))startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));
    return true;
   }
  });
  setContentView(web);web.loadUrl(site+"/");
 }
 public void onBackPressed(){
  if(web==null){finish();return;}
  WebView old=web;web=null;setup();old.destroy();
 }
}
