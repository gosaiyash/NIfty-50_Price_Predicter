from stockpredict_live.provider import YFinanceProvider

def main():
    provider = YFinanceProvider()
    data = provider.fetch_latest("NIFTY50", "1m", 30)
    print(f"Rows received : {len(data)}")
    print(f"First timestamp: {data['datetime'].iloc[0]}")
    print(f"Last timestamp : {data['datetime'].iloc[-1]}")
    print(data.tail(3).to_string(index=False))

if __name__ == "__main__":
    main()
