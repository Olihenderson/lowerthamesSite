from flask import Flask, render_template

# makes the flask app, __name__ tells flask where to look for the templates and static folders
app = Flask(__name__)


# home page, the landing page ppl see first
@app.route("/")
def index():
    # title goes in the browser tab and page tells base.html which nav link to highlight
    return render_template("index.html", title="Home", page="index")


# dashboard page, this is where the map and bar chart will go later
# trailing slash means /dashboard redirects to /dashboard/ so both work
@app.route("/dashboard/")
def dashboard():
    return render_template("dashboard.html", title="Dashboard", page="dashboard")


# about page, explains where the data comes from and why i picked the lower thames
@app.route("/about/")
def about():
    return render_template("about.html", title="About the Data", page="about")